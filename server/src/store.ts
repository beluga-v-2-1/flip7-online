/**
 * Room persistence layer.
 *
 * Uses Redis when REDIS_URL is set (production on Railway),
 * falls back to an in-memory Map for local dev.
 *
 * We store the serialisable parts of a room (roster + game state).
 * Active socket IDs are ephemeral and not stored in Redis — they're
 * re-attached on reconnect.
 */

import { createClient, type RedisClientType } from 'redis';
import type { GameState } from '@flip7/shared';
import type { RosterPlayer } from './rooms.js';

export interface PersistedRoom {
  code: string;
  hostId: string;
  players: RosterPlayer[];          // socketId will be null after restart
  state: GameState | null;
  lastActivity: number;
}

// ---------------------------------------------------------------------------
// In-memory fallback
// ---------------------------------------------------------------------------
const memStore = new Map<string, PersistedRoom>();

function memGet(code: string): PersistedRoom | null {
  return memStore.get(code) ?? null;
}
function memSet(code: string, room: PersistedRoom) {
  memStore.set(code, JSON.parse(JSON.stringify(room)));
}
function memDel(code: string) { memStore.delete(code); }
function memHas(code: string) { return memStore.has(code); }
function memKeys(): string[] { return [...memStore.keys()]; }

// ---------------------------------------------------------------------------
// Redis backend
// ---------------------------------------------------------------------------
let redis: RedisClientType | null = null;
const KEY = (code: string) => `flip7:room:${code}`;
const TTL = 7200; // 2 hours

async function initRedis() {
  if (!process.env.REDIS_URL) return;
  try {
    redis = createClient({ url: process.env.REDIS_URL }) as RedisClientType;
    redis.on('error', (e) => console.error('[redis]', e.message));
    await redis.connect();
    console.log('[redis] connected');
  } catch (e) {
    console.warn('[redis] failed to connect, using memory store:', (e as Error).message);
    redis = null;
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export async function storeInit() { await initRedis(); }

export async function storeGet(code: string): Promise<PersistedRoom | null> {
  if (redis) {
    const raw = await redis.get(KEY(code));
    return raw ? JSON.parse(raw) : null;
  }
  return memGet(code);
}

export async function storeSet(room: PersistedRoom) {
  const data: PersistedRoom = {
    ...room,
    // Strip live socket ids — they're meaningless after restart
    players: room.players.map((p) => ({ ...p, socketId: null, connected: false })),
  };
  if (redis) {
    await redis.setEx(KEY(room.code), TTL, JSON.stringify(data));
    return;
  }
  memSet(room.code, data);
}

export async function storeDel(code: string) {
  if (redis) { await redis.del(KEY(code)); return; }
  memDel(code);
}

export async function storeHas(code: string): Promise<boolean> {
  if (redis) { return (await redis.exists(KEY(code))) === 1; }
  return memHas(code);
}

export async function storeKeys(): Promise<string[]> {
  if (redis) {
    const keys = await redis.keys('flip7:room:*');
    return keys.map((k) => k.replace('flip7:room:', ''));
  }
  return memKeys();
}
