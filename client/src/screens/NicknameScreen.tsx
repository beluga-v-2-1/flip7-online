import { useState, useRef, useEffect } from 'react';

interface Props {
  initialNickname: string;
  presetRoom: string;
  busy: boolean;
  error: string | null;
  onJoin: (opts: { roomCode: string; name: string; isCreate?: boolean }) => void;
}

export default function NicknameScreen({ initialNickname, presetRoom, busy, error, onJoin }: Props) {
  // step 1 = enter name, step 2 = create or join
  const [step, setStep] = useState<'name' | 'action'>(initialNickname ? 'action' : 'name');
  const [name, setName] = useState(initialNickname);
  const [code, setCode] = useState(presetRoom);
  const nameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const trimmed = name.trim();

  useEffect(() => {
    if (step === 'name') nameRef.current?.focus();
    if (step === 'action' && presetRoom) codeRef.current?.focus();
  }, [step, presetRoom]);

  if (step === 'name') {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center px-6 py-10">
        <div className="w-full max-w-xs">
          <div className="text-center mb-10">
            <div className="text-7xl font-black tracking-tight bg-gradient-to-br from-amber-300 via-orange-400 to-rose-500 bg-clip-text text-transparent mb-1">
              FLIP 7
            </div>
            <p className="text-slate-400 text-sm">Press your luck. Seven numbers. One wrong draw.</p>
          </div>

          <p className="text-slate-200 font-semibold text-lg mb-3 text-center">What's your name?</p>
          <input
            ref={nameRef}
            value={name}
            maxLength={20}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && trimmed) setStep('action'); }}
            placeholder="Enter your nickname"
            autoComplete="off"
            className="w-full rounded-2xl bg-slate-900 border-2 border-slate-700 px-5 py-4 text-xl
              text-center font-bold focus:outline-none focus:border-amber-500 mb-4 tracking-wide"
          />
          <button
            disabled={!trimmed || busy}
            onClick={() => setStep('action')}
            className="w-full rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40
              text-slate-950 font-black text-xl py-4 transition active:scale-[0.98]"
          >
            Continue →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-xs">
        <div className="text-center mb-8">
          <div className="text-5xl font-black bg-gradient-to-br from-amber-300 via-orange-400 to-rose-500 bg-clip-text text-transparent mb-1">
            FLIP 7
          </div>
          <button
            onClick={() => setStep('name')}
            className="text-sm text-slate-400 hover:text-amber-300 transition"
          >
            Playing as <span className="font-bold text-slate-200">{trimmed}</span> · change
          </button>
        </div>

        {/* Create */}
        <button
          disabled={busy}
          onClick={() => onJoin({ roomCode: '', name: trimmed, isCreate: true })}
          className="w-full rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40
            text-slate-950 font-black text-xl py-4 mb-6 transition active:scale-[0.98]"
        >
          🎮 Create a room
        </button>

        {/* Divider */}
        <div className="flex items-center gap-3 mb-6">
          <div className="h-px flex-1 bg-slate-800" />
          <span className="text-sm font-semibold text-slate-500">or join with a code</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        {/* Join */}
        <p className="text-slate-400 text-sm text-center mb-3">
          Enter the 6-digit code your friend shared
        </p>
        <input
          ref={codeRef}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          onKeyDown={(e) => { if (e.key === 'Enter' && code.length === 6 && trimmed) onJoin({ roomCode: code, name: trimmed }); }}
          placeholder="000000"
          inputMode="numeric"
          autoComplete="off"
          className="w-full rounded-2xl bg-slate-900 border-2 border-slate-700 px-5 py-4 text-3xl
            text-center font-black tracking-[0.4em] focus:outline-none focus:border-amber-500 mb-3
            placeholder:text-slate-700"
        />
        <button
          disabled={busy || code.length !== 6}
          onClick={() => onJoin({ roomCode: code, name: trimmed })}
          className="w-full rounded-2xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40
            font-black text-xl py-4 transition active:scale-[0.98] border border-slate-700"
        >
          Join room
        </button>

        {presetRoom && (
          <p className="text-center text-xs text-amber-400 mt-3">
            ✓ Invite code pre-filled — tap Join room
          </p>
        )}
        {error && (
          <p className="text-center text-sm text-rose-400 mt-3 font-semibold">{error}</p>
        )}
      </div>
    </div>
  );
}
