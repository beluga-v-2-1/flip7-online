import { useState } from 'react';

interface Props {
  initialNickname: string;
  presetRoom: string;
  busy: boolean;
  error: string | null;
  onJoin: (opts: { roomCode: string; name: string; isCreate?: boolean }) => void;
}

export default function NicknameScreen({ initialNickname, presetRoom, busy, error, onJoin }: Props) {
  const [name, setName] = useState(initialNickname);
  const [code, setCode] = useState(presetRoom);
  const trimmed = name.trim();

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-6xl font-black tracking-tight bg-gradient-to-br from-amber-300 via-orange-400 to-rose-500 bg-clip-text text-transparent">
            FLIP 7
          </div>
          <p className="text-slate-400 mt-2 text-sm">
            Press your luck. Seven unique numbers. One wrong draw.
          </p>
        </div>

        <label className="block text-sm font-medium text-slate-300 mb-1" htmlFor="nick">
          Nickname
        </label>
        <input
          id="nick"
          value={name}
          maxLength={20}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Alex"
          className="w-full rounded-xl bg-slate-900 border border-slate-700 px-4 py-3 text-lg
            focus:outline-none focus:ring-2 focus:ring-amber-500 mb-4"
        />

        <button
          disabled={busy || !trimmed}
          onClick={() => onJoin({ roomCode: '', name: trimmed, isCreate: true })}
          className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40
            text-slate-950 font-bold text-lg py-3.5 mb-3 transition"
        >
          Create a room
        </button>

        <div className="flex items-center gap-2 my-4">
          <div className="h-px flex-1 bg-slate-800" />
          <span className="text-xs text-slate-500 uppercase tracking-wider">or join</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        <div className="flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 5))}
            placeholder="CODE"
            className="w-full rounded-xl bg-slate-900 border border-slate-700 px-4 py-3 text-lg
              tracking-[0.3em] font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <button
            disabled={busy || !trimmed || code.length !== 5}
            onClick={() => onJoin({ roomCode: code, name: trimmed })}
            className="rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40
              font-bold px-6 transition"
          >
            Join
          </button>
        </div>

        {presetRoom && (
          <p className="text-center text-xs text-amber-400/80 mt-3">
            Invite link detected — enter your nickname and hit Join.
          </p>
        )}
        {error && (
          <p className="text-center text-sm text-rose-400 mt-3">{error}</p>
        )}
      </div>
    </div>
  );
}
