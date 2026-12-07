import { useState } from 'react';
import type { RoundSummary } from '@shared/types';

interface Props {
  summary: RoundSummary;
  targetScore: number;
  onNext: () => void;
}

/** Full round-math breakdown with updated cumulative scores. */
export default function RoundSummaryModal({ summary, targetScore, onNext }: Props) {
  const [clicked, setClicked] = useState(false);
  const sorted = [...summary.entries].sort((a, b) => b.totalScore - a.totalScore);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl
        max-h-[90dvh] overflow-y-auto thin-scroll p-6">
        <div className="text-center mb-4">
          <h2 className="text-xl font-black">
            {summary.tiebreak ? '⚖️ Tie at the top — tiebreaker!' : `Round ${summary.round} results`}
          </h2>
          <p className="text-sm text-slate-400 mt-1">{summary.reason}</p>
        </div>

        <div className="space-y-2.5">
          {sorted.map((e) => {
            const reached = e.totalScore >= targetScore;
            return (
              <div
                key={e.playerId}
                className={`rounded-xl border p-3 ${e.busted ? 'border-rose-500/30 bg-rose-500/5' : 'border-slate-800 bg-slate-800/40'}`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-bold">
                    {e.name} {e.busted && <span className="text-rose-400 text-xs">— BUSTED</span>}
                    {e.flip7 && <span className="text-amber-300 text-xs">— FLIP 7! +15</span>}
                  </span>
                  <span className="tabular-nums">
                    <span className="font-black text-lg text-amber-300">{e.totalScore}</span>
                    <span className="text-xs text-slate-500"> total</span>
                  </span>
                </div>
                <div className="text-xs text-slate-400 font-mono">
                  ({e.numbers.length ? e.numbers.join('+') : '0'}) sum {e.numberSum}
                  {e.x2 && <> × <span className="text-amber-300">2</span></>}
                  {e.plusSum > 0 && <> + {e.plusSum} mods</>}
                  {e.flip7 && <> + 15 flip7</>}
                  {' = '}
                  <b className={e.busted ? 'text-rose-400' : 'text-slate-200'}>
                    {e.busted ? '0 (bust override)' : `${e.roundScore} pts`}
                  </b>
                </div>
                {reached && (
                  <div className="text-[11px] text-emerald-400 font-semibold mt-1">
                    ★ Reached the target ({targetScore})
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <button
          disabled={clicked}
          onClick={() => { setClicked(true); onNext(); }}
          className="w-full mt-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950
            font-black text-lg py-3.5 transition"
        >
          {summary.tiebreak ? 'Deal the tiebreaker round' : 'Deal next round'}
        </button>
      </div>
    </div>
  );
}
