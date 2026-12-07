import express from 'express';
import http from 'node:http';
import cors from 'cors';
import { Server as SocketServer, type Socket } from 'socket.io';
import {
  createGame, startGame, hit, stay, chooseTarget, chooseGive, nextRound,
  type Rng,
} from '@flip7/shared';
import { seededRng } from '@flip7/shared';
import { RoomManager, type Room } from './rooms.js';

const app = express();
app.use(cors());
app.get('/health', (_req, res) => res.json({ ok: true }));

const server = http.createServer(app);
const io = new SocketServer(server, { cors: { origin: '*' } });
const manager = new RoomManager();

setInterval(() => manager.sweepIdleRooms(), 5 * 60 * 1000);

interface JoinPayload {
  roomCode: string;
  playerId: string;
  name: string;
  isCreate?: boolean;
  targetScore?: number;
}

function roomRng(): Rng {
  const seed = Math.floor(Math.random() * 2 ** 31);
  return seededRng(seed);
}

function broadcast(room: Room, exceptSocketId?: string): void {
  const payload = room.publicState();
  for (const p of room.players.values()) {
    if (p.socketId && p.socketId !== exceptSocketId) {
      io.to(p.socketId).emit('state', payload);
    }
  }
}

function armAndBroadcast(room: Room): void {
  room.armTimers({
    onAutoStay: (playerId) => {
      const s = room.state;
      if (!s || s.phase !== 'playing' || s.turnPlayerId !== playerId) return;
      room.state = stay(s, playerId);
      console.log(`[room ${room.code}] auto-stay for disconnected ${playerId}`);
      broadcast(room);
    },
    onAutoTarget: () => {
      const s = room.state;
      if (!s || !s.pendingAction) return;
      const target = s.pendingAction.eligibleTargets[0];
      room.state = chooseTarget(s, target, roomRng());
      console.log(`[room ${room.code}] auto-target for disconnected caster`);
      broadcast(room);
    },
    onAutoGive: (playerId) => {
      const s = room.state;
      if (!s || !s.pendingGive || s.pendingGive.playerId !== playerId) return;
      room.state = chooseGive(s, null, roomRng());
      broadcast(room);
    },
  });
  broadcast(room);
}

io.on('connection', (socket: Socket) => {
  let currentRoom: Room | null = null;
  let currentPlayerId: string | null = null;

  const leaveCurrentRoom = () => {
    if (!currentRoom || !currentPlayerId) return;
    currentRoom.setDisconnected(currentPlayerId);
    // In the lobby, actually remove the player
    if (!currentRoom.gameStarted() && currentRoom.players.has(currentPlayerId)) {
      currentRoom.removePlayer(currentPlayerId);
    }
    broadcast(currentRoom);
    if (currentRoom.players.size === 0) {
      currentRoom.dispose();
      manager.deleteRoom(currentRoom.code);
    }
    currentRoom = null;
    currentPlayerId = null;
  };

  socket.on('room:join', (payload: JoinPayload, ack?: (res: { ok: boolean; error?: string; roomCode?: string }) => void) => {
    const code = (payload?.roomCode ?? '').toUpperCase().trim();
    const name = (payload?.name ?? '').trim().slice(0, 20);
    const playerId = payload?.playerId ?? '';
    if (!name || !playerId) { ack?.({ ok: false, error: 'Nickname required.' }); return; }

    let room: Room | undefined;
    if (payload?.isCreate) {
      room = manager.createRoom(playerId);
    } else {
      room = manager.getRoom(code);
      if (!room) { ack?.({ ok: false, error: 'Room not found. Check the code.' }); return; }
    }

    // reconnect or new join
    const existing = room.players.get(playerId);
    if (existing) {
      room.reattach(playerId, name, socket.id);
    } else {
      if (room.gameStarted()) { ack?.({ ok: false, error: 'Game already in progress.' }); return; }
      if (room.players.size >= 10) { ack?.({ ok: false, error: 'Room is full (max 10).' }); return; }
      if ([...room.players.values()].some((p) => p.name.toLowerCase() === name.toLowerCase())) {
        ack?.({ ok: false, error: 'That nickname is taken in this room.' }); return;
      }
      room.addPlayer(playerId, name, socket.id);
    }
    room.lastActivity = Date.now();

    leaveCurrentRoomSilently();
    currentRoom = room;
    currentPlayerId = playerId;

    ack?.({ ok: true, roomCode: room.code });
    armAndBroadcast(room);
  });

  function leaveCurrentRoomSilently() {
    if (currentRoom && currentPlayerId) {
      currentRoom.setDisconnected(currentPlayerId);
    }
  }

  socket.on('room:leave', () => { leaveCurrentRoom(); });

  socket.on('game:start', (payload: { targetScore?: number }, ack?: (res: { ok: boolean; error?: string }) => void) => {
    const room = currentRoom;
    if (!room) { ack?.({ ok: false, error: 'Not in a room.' }); return; }
    if (room.hostId !== currentPlayerId) { ack?.({ ok: false, error: 'Only the host can start.' }); return; }
    if (room.gameStarted()) { ack?.({ ok: false, error: 'Game already running.' }); return; }
    if (room.players.size < 2) { ack?.({ ok: false, error: 'Need at least 2 players.' }); return; }
    const target = clampTarget(payload?.targetScore);
    room.state = createGame(room.seatPlayers(), target, roomRng());
    room.state = startGame(room.state, roomRng());
    ack?.({ ok: true });
    armAndBroadcast(room);
  });

  socket.on('action', (payload: { type: string; targetId?: string; recipientId?: string | null }, ack?: (res: { ok: boolean; error?: string }) => void) => {
    const room = currentRoom;
    const s = room?.state;
    if (!room || !s || !currentPlayerId) { ack?.({ ok: false, error: 'No game.' }); return; }
    const me = currentPlayerId;
    let ok = true;
    let error: string | undefined;

    switch (payload?.type) {
      case 'hit': {
        if (s.phase !== 'playing' || s.turnPlayerId !== me) { ok = false; error = 'Not your turn.'; break; }
        room.state = hit(s, roomRng());
        break;
      }
      case 'stay': {
        if (s.phase !== 'playing' || s.turnPlayerId !== me) { ok = false; error = 'Not your turn.'; break; }
        room.state = stay(s, me);
        break;
      }
      case 'chooseTarget': {
        if (!s.pendingAction || s.pendingAction.casterId !== me) { ok = false; error = 'You cannot choose that target.'; break; }
        if (!payload?.targetId) { ok = false; error = 'Pick a target.'; break; }
        room.state = chooseTarget(s, payload.targetId, roomRng());
        break;
      }
      case 'chooseGive': {
        if (!s.pendingGive || s.pendingGive.playerId !== me) { ok = false; error = 'Not your choice.'; break; }
        room.state = chooseGive(s, payload?.recipientId ?? null, roomRng());
        break;
      }
      case 'nextRound': {
        if (s.phase !== 'roundEnd') { ok = false; error = 'Round not over.'; break; }
        room.state = nextRound(s, roomRng());
        break;
      }
      default:
        ok = false;
        error = 'Unknown action.';
    }

    ack?.({ ok, error });
    if (ok) {
      room.lastActivity = Date.now();
      armAndBroadcast(room);
    }
  });

  socket.on('disconnect', () => {
    leaveCurrentRoom();
  });
});

function clampTarget(value: number | undefined): number {
  if (!value || Number.isNaN(value)) return 200;
  return Math.max(50, Math.min(1000, Math.round(value)));
}

const PORT = Number(process.env.PORT ?? 3001);
server.listen(PORT, () => {
  console.log(`Flip 7 server listening on http://localhost:${PORT}`);
});
