import { useState } from 'react';

interface Props {
  myTurn: boolean;
  roundLive: boolean;
  onHit: () => void;
  onStay: () => void;
  liveScore: number;
}

/** Big thumb-friendly HIT / STAY buttons, pinned to the bottom on mobile. */
export default function Controls({ myTurn, roundLive, onHit, onStay, liveScore }: Props) {
  const [stayConfirm, setStayConfirm] = useState(false);

  if (!roundLive) return null;

  return (
    <div
      className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-800 bg-slate-950/95
        backdrop-blur px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]"
    >
      <div className="max-w-3xl mx-auto">
        {myTurn ? (
          stayConfirm ? (
            <div className="flex gap-3 items-center">
              <p className="flex-1 text-sm text-slate-300">
                Bank <span className="font-bold text-sky-300">{liveScore} pts</span> and sit out this round?
              </p>
              <button
                onClick={() => { setStayConfirm(false); onStay(); }}
                className="rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-lg
                  px-8 h-14 min-w-28 transition"
              >
                Yes, STAY
              </button>
              <button
                onClick={() => setStayConfirm(false)}
                className="rounded-2xl bg-slate-800 hover:bg-slate-700 font-bold h-14 px-5 transition"
              >
                Keep going
              </button>
            </div>
          ) : (
            <div className="flex gap-3">
              <button
                onClick={() => { setStayConfirm(false); onHit(); }}
                className="flex-1 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98]
                  text-slate-950 font-black text-2xl h-16 tracking-wide transition"
              >
                HIT
              </button>
              <button
                onClick={() => setStayConfirm(true)}
                className="flex-1 rounded-2xl bg-sky-500 hover:bg-sky-400 active:scale-[0.98]
                  text-slate-950 font-black text-2xl h-16 tracking-wide transition"
              >
                STAY
              </button>
            </div>
          )
        ) : (
          <p className="text-center text-sm text-slate-500 h-16 flex items-center justify-center">
            Watch the table — buttons appear when it's your turn.
          </p>
        )}
      </div>
    </div>
  );
}
