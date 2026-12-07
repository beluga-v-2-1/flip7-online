import { useState, useEffect, useRef } from 'react';

interface Props {
  myTurn: boolean;
  roundLive: boolean;
  onHit: () => void;
  onStay: () => void;
  liveScore: number;
  turnDeadline: number | null;
}

const TOTAL = 15;
const RADIUS = 22;
const CIRC = 2 * Math.PI * RADIUS;

/** Circular countdown ring that drains over TOTAL seconds. */
function CountdownRing({ deadline }: { deadline: number | null }) {
  const [remaining, setRemaining] = useState(TOTAL);
  const raf = useRef<number>(0);

  useEffect(() => {
    if (!deadline) { setRemaining(TOTAL); return; }
    const tick = () => {
      const left = Math.max(0, (deadline - Date.now()) / 1000);
      setRemaining(left);
      if (left > 0) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [deadline]);

  const pct = remaining / TOTAL;
  const urgent = remaining < 5;
  const stroke = pct * CIRC;

  return (
    <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
      <svg className="absolute inset-0 -rotate-90" width="56" height="56">
        <circle cx="28" cy="28" r={RADIUS} fill="none" stroke="#1e293b" strokeWidth="4" />
        <circle
          cx="28" cy="28" r={RADIUS} fill="none"
          stroke={urgent ? '#ef4444' : '#f59e0b'}
          strokeWidth="4"
          strokeDasharray={CIRC}
          strokeDashoffset={CIRC - stroke}
          strokeLinecap="round"
          className="transition-all duration-100"
        />
      </svg>
      <span className={`text-sm font-black tabular-nums z-10 ${urgent ? 'text-rose-400' : 'text-amber-300'}`}>
        {Math.ceil(remaining)}
      </span>
    </div>
  );
}

export default function Controls({ myTurn, roundLive, onHit, onStay, liveScore, turnDeadline }: Props) {
  const [stayConfirm, setStayConfirm] = useState(false);
  const vibratedRef = useRef(false);

  // Vibrate when it becomes our turn
  useEffect(() => {
    if (myTurn && !vibratedRef.current) {
      vibratedRef.current = true;
      try { navigator.vibrate?.([80, 40, 80]); } catch { /* unsupported */ }
    }
    if (!myTurn) vibratedRef.current = false;
  }, [myTurn]);

  if (!roundLive) return null;

  return (
    <div
      className={`fixed bottom-0 inset-x-0 z-30 border-t bg-slate-950/97 backdrop-blur
        px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] transition-colors duration-500
        ${myTurn ? 'border-amber-500/60' : 'border-slate-800'}`}
    >
      <div className="max-w-3xl mx-auto">
        {myTurn ? (
          stayConfirm ? (
            <div className="flex gap-3 items-center">
              <p className="flex-1 text-sm text-slate-300 leading-snug">
                Bank <span className="font-black text-sky-300">{liveScore} pts</span> now?
              </p>
              <button
                onClick={() => { setStayConfirm(false); onStay(); }}
                className="rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-lg
                  px-6 h-14 transition active:scale-[0.97]"
              >
                Yes, STAY
              </button>
              <button
                onClick={() => setStayConfirm(false)}
                className="rounded-2xl bg-slate-800 hover:bg-slate-700 font-bold h-14 px-4 transition"
              >
                Back
              </button>
            </div>
          ) : (
            <div className="flex gap-3 items-center">
              {/* Countdown ring */}
              <CountdownRing deadline={turnDeadline} />
              <button
                onClick={() => { setStayConfirm(false); onHit(); }}
                className="flex-1 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.97]
                  text-slate-950 font-black text-2xl h-16 tracking-wide transition shadow-lg shadow-emerald-500/20"
              >
                HIT
              </button>
              <button
                onClick={() => setStayConfirm(true)}
                className="flex-1 rounded-2xl bg-sky-500 hover:bg-sky-400 active:scale-[0.97]
                  text-slate-950 font-black text-2xl h-16 tracking-wide transition shadow-lg shadow-sky-500/20"
              >
                STAY
              </button>
            </div>
          )
        ) : (
          <div className="h-16 flex items-center justify-center">
            <p className="text-sm text-slate-600 text-center">
              Waiting for your turn…
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
