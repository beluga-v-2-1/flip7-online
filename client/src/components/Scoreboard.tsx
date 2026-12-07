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
    <section aria-label="Scoreboard" className="px-3 pt-3">
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-800">
              <th className="py-2 pl-3 text-left font-medium">#</th>
              <th className="py-2 text-left font-medium">Player</th>
              <th className="py-2 text-left font-medium">Status</th>
              <th className="py-2 text-right font-medium pr-1">Round</th>
              <th className="py-2 text-right font-medium pr-3">Total</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((p, i) => {
              const progress = Math.min(100, (p.totalScore / targetScore) * 100);
              return (
                <tr
                  key={p.id}
                  className={`border-b border-slate-800/50 last:border-0 ${
                    p.id === turnPlayerId ? 'bg-amber-500/5' : ''
                  }`}
                >
                  <td className="py-2 pl-3 text-slate-500 font-medium">{i + 1}</td>
                  <td className="py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-[10px] font-black text-slate-950"
                        style={{ background: p.color }}
                      >
                        {p.name[0]?.toUpperCase()}
                      </span>
                      <span className={`truncate font-medium ${p.id === myId ? 'text-amber-300' : ''}`}>
                        {p.name}
                      </span>
                      {p.id === dealerId && (
                        <span title="Dealer" className="text-xs">🎲</span>
                      )}
                      {p.id === turnPlayerId && (
                        <span className="text-[10px] bg-amber-500 text-slate-950 font-bold rounded-full px-1.5">
                          TURN
                        </span>
                      )}
                    </div>
                    {/* progress bar toward target */}
                    <div className="h-1 mt-1 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-500 transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </td>
                  <td className="py-2"><StatusChip status={p.status} /></td>
                  <td className="py-2 text-right pr-1 tabular-nums font-semibold text-slate-300">
                    {p.status === 'busted' ? '0' : `+${calcRoundScore(p)}`}
                  </td>
                  <td className="py-2 text-right pr-3 tabular-nums font-black text-amber-300">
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
    active: ['text-emerald-300', '●'],
    stayed: ['text-sky-300', '✋'],
    frozen: ['text-cyan-300', '❄'],
    busted: ['text-rose-300', '✖'],
    flip7: ['text-amber-300', '🎯'],
  };
  const [cls, icon] = map[status];
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${cls}`}>
      <span aria-hidden>{icon}</span>
      <span className="hidden sm:inline">{status === 'flip7' ? 'FLIP 7' : status[0].toUpperCase() + status.slice(1)}</span>
    </span>
  );
}
