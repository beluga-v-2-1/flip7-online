import { io, type Socket } from 'socket.io-client';
import type { GameState } from '@shared/types';

export interface RosterPlayer {
  id: string;
  name: string;
  color: string;
  connected: boolean;
  socketId: string | null;
}

export interface RoomState {
  roomCode: string;
  hostId: string;
  players: RosterPlayer[];
  state: GameState | null;
  drawPileCount: number;
  discardPileCount: number;
}

const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? '';

export const socket: Socket = io(SERVER_URL, { autoConnect: false });

export function joinRoom(opts: {
  roomCode: string;
  playerId: string;
  name: string;
  isCreate?: boolean;
}): Promise<{ ok: boolean; error?: string; roomCode?: string }> {
  return new Promise((resolve) => {
    socket.emit('room:join', opts, (res: { ok: boolean; error?: string; roomCode?: string }) => resolve(res));
  });
}

export function startGame(targetScore: number): Promise<{ ok: boolean; error?: string }> {
  return new Promise((resolve) => {
    socket.emit('game:start', { targetScore }, (res: { ok: boolean; error?: string }) => resolve(res));
  });
}

export function sendAction(payload: {
  type: 'hit' | 'stay' | 'chooseTarget' | 'chooseGive' | 'nextRound';
  targetId?: string;
  recipientId?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  return new Promise((resolve) => {
    socket.emit('action', payload, (res: { ok: boolean; error?: string }) => resolve(res));
  });
}
