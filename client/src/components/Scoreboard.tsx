import type { PlayerState } from '@shared/types';
import { calcRoundScore } from '@shared/scoring';

interface Props {
  ranked: PlayerState[];
  targetScore: number;
  dealerId: string | undefined;
  turnPlayerId: string | null;
  myId: string;
}

export default function Scoreboard({ ranked, targetScore, dealerId, turnPlayerId, myId }: Props) {
  return (
    <section aria-label="Scoreboard">
      <div className="text-[10px] uppercase tracking-widest text-slate-600 mb-1 px-0.5">Standings</div>
      <div className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-[9px] uppercase tracking-wider text-slate-600 border-b border-slate-800">
              <th className="py-1.5 pl-3 text-left font-medium w-5">#</th>
              <th className="py-1.5 text-left font-medium">Player</th>
              <th className="py-1.5 text-center font-medium">Status</th>
              <th className="py-1.5 text-right font-medium pr-1">Round</th>
              <th className="py-1.5 text-right font-medium pr-3 w-20">Total / {targetScore}</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((p, i) => {
              const progress = Math.min(100, (p.totalScore / targetScore) * 100);
              const isTurn = p.id === turnPlayerId;
              return (
                <tr
                  key={p.id}
                  className={`border-b border-slate-800/40 last:border-0 ${isTurn ? 'bg-amber-500/8' : ''}`}
                >
                  <td className="py-1.5 pl-3 text-slate-600 font-semibold">{i + 1}</td>
                  <td className="py-1.5 pr-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center text-[9px] font-black text-slate-950"
                        style={{ background: p.color }}
                      >
                        {p.name[0]?.toUpperCase()}
                      </span>
                      <span className={`truncate font-semibold ${p.id === myId ? 'text-amber-300' : 'text-slate-200'}`}>
                        {p.name}
                      </span>
                      {p.id === dealerId && <span className="text-[10px] opacity-60">🎲</span>}
                      {isTurn && (
                        <span className="text-[8px] bg-amber-500 text-slate-950 font-black rounded-full px-1 shrink-0">
                          TURN
                        </span>
                      )}
                    </div>
                    <div className="h-1 mt-0.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-500 transition-all duration-500"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </td>
                  <td className="py-1.5 text-center">
                    <StatusChip status={p.status} />
                  </td>
                  <td className="py-1.5 text-right pr-1 tabular-nums font-semibold text-slate-400">
                    +{p.status === 'busted' ? '0' : calcRoundScore(p)}
                  </td>
                  <td className="py-1.5 text-right pr-3 tabular-nums font-black text-amber-300">
                    {p.totalScore}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function StatusChip({ status }: { status: PlayerState['status'] }) {
  const map: Record<PlayerState['status'], [string, string]> = {
    active:  ['text-emerald-400', '●'],
    stayed:  ['text-sky-400',     '✋'],
    frozen:  ['text-cyan-400',    '❄'],
    busted:  ['text-rose-400',    '✖'],
    flip7:   ['text-amber-400',   '🎯'],
  };
  const [cls, icon] = map[status];
  return (
    <span className={`text-[11px] font-bold ${cls}`} aria-label={status}>
      {icon}
    </span>
  );
}
