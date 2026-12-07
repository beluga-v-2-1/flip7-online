import { useState } from 'react';
import { startGame } from '../lib/socket';
import type { RoomState } from '../lib/socket';
import { deckCounts } from '@shared/deck';

interface Props {
  room: RoomState;
  myId: string;
  onLeave: () => void;
}

export default function Lobby({ room, myId, onLeave }: Props) {
  const [target, setTarget] = useState(200);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isHost = room.hostId === myId;
  const counts = deckCounts();

  const inviteLink = `${window.location.origin}/?room=${room.roomCode}`;

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(label);
    setTimeout(() => setCopied(null), 1500);
  };

  const handleStart = async () => {
    const res = await startGame(target);
    if (!res.ok) setError(res.error ?? 'Could not start.');
  };

  return (
    <div className="min-h-dvh flex flex-col items-center px-4 py-8">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-black">
            <span className="bg-gradient-to-r from-amber-300 to-rose-500 bg-clip-text text-transparent">FLIP 7</span>
            <span className="text-slate-500 text-sm font-normal ml-2">Lobby</span>
          </h1>
          <button onClick={onLeave} className="text-sm text-slate-400 hover:text-slate-200 underline">
            Leave
          </button>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 mb-4 text-center">
          <div className="text-xs uppercase tracking-widest text-slate-500 mb-1">Room code</div>
          <div className="text-5xl font-black font-mono tracking-[0.3em] text-amber-400">
            {room.roomCode}
          </div>
          <p className="text-xs text-slate-500 mt-1">Share this code with friends</p>
          <div className="flex gap-2 mt-4">
            <button
              onClick={() => copy(room.roomCode, 'Code')}
              className="flex-1 rounded-xl bg-slate-800 hover:bg-slate-700 py-2.5 text-sm font-semibold transition"
            >
              {copied === 'Code' ? '✓ Copied!' : 'Copy Room Code'}
            </button>
            <button
              onClick={() => copy(inviteLink, 'Link')}
              className="flex-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 py-2.5 text-sm font-bold transition"
            >
              {copied === 'Link' ? '✓ Copied!' : 'Copy Invite Link'}
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 mb-4">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="font-semibold">Players ({room.players.length}/10)</h2>
            <span className="text-xs text-slate-500">2+ to start</span>
          </div>
          <ul className="space-y-2">
            {room.players.map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-slate-950 shrink-0"
                  style={{ background: p.color }}
                >
                  {p.name[0]?.toUpperCase()}
                </span>
                <span className="font-medium">{p.name}{p.id === myId && ' (you)'}</span>
                {p.id === room.hostId && (
                  <span className="text-[10px] uppercase font-bold bg-amber-500 text-slate-950 rounded-full px-2 py-0.5">
                    Host
                  </span>
                )}
                {!p.connected && (
                  <span className="text-[10px] uppercase text-slate-500">offline</span>
                )}
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500 mt-3">
            Share the invite link — friends join straight from their phones, no account needed.
          </p>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 mb-4">
          <label className="block text-sm font-medium text-slate-300 mb-2" htmlFor="target">
            Target score
          </label>
          <div className="flex items-center gap-3">
            <input
              id="target"
              type="number"
              min={50}
              max={1000}
              step={10}
              value={target}
              disabled={!isHost}
              onChange={(e) => setTarget(Number(e.target.value))}
              className="w-28 rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-lg
                focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-60"
            />
            <span className="text-sm text-slate-400">
              {isHost ? 'First to reach it (or highest above it) wins' : 'The host sets this'}
            </span>
          </div>
        </div>

        {isHost ? (
          <button
            onClick={handleStart}
            disabled={room.players.length < 2}
            className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40
              text-slate-950 font-bold text-lg py-4 mb-3 transition"
          >
            {room.players.length < 2 ? 'Need at least 2 players' : 'Start Game'}
          </button>
        ) : (
          <p className="text-center text-sm text-slate-400 py-3">
            Waiting for the host to start…
          </p>
        )}
        {error && <p className="text-center text-sm text-rose-400">{error}</p>}

        <p className="text-center text-[11px] text-slate-600 mt-4">
          {counts.total}-card official deck · {counts.numberCards} numbers · {counts.modifiers} modifiers · {counts.actions} actions
        </p>
      </div>
    </div>
  );
}
