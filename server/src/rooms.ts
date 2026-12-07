import type { GameState } from '@flip7/shared';
import { storeSet, storeDel } from './store.js';

export const AVATAR_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#84cc16', '#22c55e',
  '#14b8a6', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
];

export interface RosterPlayer {
  id: string;
  name: string;
  color: string;
  connected: boolean;
  socketId: string | null;
}

export interface PublicState {
  roomCode: string;
  hostId: string;
  players: RosterPlayer[];
  state: GameState | null;
  drawPileCount: number;
  discardPileCount: number;
}

export class Room {
  readonly code: string;
  hostId: string;
  players = new Map<string, RosterPlayer>();
  state: GameState | null = null;
  lastActivity = Date.now();
  private timers: NodeJS.Timeout[] = [];

  constructor(code: string, hostId: string) {
    this.code = code;
    this.hostId = hostId;
  }

  addPlayer(id: string, name: string, socketId: string): RosterPlayer {
    const color = AVATAR_COLORS[this.players.size % AVATAR_COLORS.length];
    const player: RosterPlayer = { id, name, color, connected: true, socketId };
    this.players.set(id, player);
    this.persist();
    return player;
  }

  reattach(id: string, name: string | null, socketId: string): RosterPlayer | null {
    const p = this.players.get(id);
    if (!p) return null;
    if (name && name.trim()) p.name = name.trim().slice(0, 20);
    p.connected = true;
    p.socketId = socketId;
    this.persist();
    return p;
  }

  setDisconnected(id: string): void {
    const p = this.players.get(id);
    if (p) { p.connected = false; p.socketId = null; }
    this.persist();
  }

  removePlayer(id: string): void {
    this.players.delete(id);
    if (this.hostId === id) {
      this.hostId = [...this.players.keys()][0] ?? '';
    }
    this.persist();
  }

  gameStarted(): boolean {
    return this.state !== null && this.state.phase !== 'lobby';
  }

  seatPlayers(): { id: string; name: string; color: string }[] {
    return [...this.players.values()].map((p) => ({ id: p.id, name: p.name, color: p.color }));
  }

  publicState(): PublicState {
    const state = this.state;
    return {
      roomCode: this.code,
      hostId: this.hostId,
      players: [...this.players.values()],
      state: state ? { ...state, drawPile: [], discardPile: [] } : null,
      drawPileCount: state ? state.drawPile.length : 0,
      discardPileCount: state ? state.discardPile.length : 0,
    };
  }

  persist() {
    this.lastActivity = Date.now();
    storeSet({
      code: this.code,
      hostId: this.hostId,
      players: [...this.players.values()],
      state: this.state,
      lastActivity: this.lastActivity,
    }).catch(() => { /* best-effort */ });
  }

  delete() {
    storeDel(this.code).catch(() => {});
  }

  armTimers(handlers: {
    onAutoStay: (playerId: string) => void;
    onAutoTarget: () => void;
    onAutoGive: (playerId: string) => void;
  }): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    const s = this.state;
    if (!s) return;
    const disconnected = (id: string) => !this.players.get(id)?.connected;

    if (s.phase === 'playing' && s.turnPlayerId && disconnected(s.turnPlayerId)) {
      this.timers.push(setTimeout(() => handlers.onAutoStay(s.turnPlayerId!), 60_000));
    }
    if (s.phase === 'pendingAction' && s.pendingAction && disconnected(s.pendingAction.casterId)) {
      this.timers.push(setTimeout(() => handlers.onAutoTarget(), 60_000));
    }
    if (s.phase === 'pendingGive' && s.pendingGive && disconnected(s.pendingGive.playerId)) {
      this.timers.push(setTimeout(() => handlers.onAutoGive(s.pendingGive!.playerId), 60_000));
    }
  }

  dispose(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }
}

export class RoomManager {
  private rooms = new Map<string, Room>();

  generateCode(): string {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    if (this.rooms.has(code)) return this.generateCode();
    return code;
  }

  createRoom(hostId: string): Room {
    const room = new Room(this.generateCode(), hostId);
    this.rooms.set(room.code, room);
    return room;
  }

  /** Load a room from the in-memory cache or restore it from a persisted record. */
  loadRoom(code: string, persisted: { hostId: string; players: RosterPlayer[]; state: GameState | null; lastActivity: number }): Room {
    let room = this.rooms.get(code);
    if (!room) {
      room = new Room(code, persisted.hostId);
      room.state = persisted.state;
      room.lastActivity = persisted.lastActivity;
      for (const p of persisted.players) {
        room.players.set(p.id, { ...p, connected: false, socketId: null });
      }
      this.rooms.set(code, room);
    }
    return room;
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code.trim());
  }

  deleteRoom(code: string): void {
    this.rooms.get(code)?.delete();
    this.rooms.delete(code);
  }

  sweepIdleRooms(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms) {
      const everyoneGone = [...room.players.values()].every((p) => !p.connected);
      if (
        now - room.lastActivity > 2 * 60 * 60 * 1000 ||
        (everyoneGone && now - room.lastActivity > 10 * 60 * 1000)
      ) {
        room.dispose();
        room.delete();
        this.rooms.delete(code);
      }
    }
  }
}
