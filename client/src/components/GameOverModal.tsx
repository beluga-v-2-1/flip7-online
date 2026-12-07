import type { RoundSummary, PlayerState } from '@shared/types';

interface Props {
  summary: RoundSummary;
  winner: PlayerState | null;
  onLeave: () => void;
}

export default function GameOverModal({ summary, winner, onLeave }: Props) {
  const sorted = [...summary.entries].sort((a, b) => b.totalScore - a.totalScore);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-amber-500/30 rounded-3xl p-6 text-center">
        <div className="text-5xl mb-2">🏆</div>
        <h2 className="text-2xl font-black">
          {winner ? `${winner.name} wins!` : 'Game over'}
        </h2>
        <p className="text-slate-400 text-sm mt-1">
          {winner ? `${winner.totalScore} points — game over` : 'No winner determined'}
        </p>

        <div className="mt-4 space-y-1.5 text-sm">
          {sorted.map((e, i) => (
            <div key={e.playerId} className="flex items-center justify-between rounded-lg bg-slate-800/60 px-3 py-2">
              <span className="font-semibold">
                {i + 1}. {e.name}
              </span>
              <span className="tabular-nums font-black text-amber-300">{e.totalScore}</span>
            </div>
          ))}
        </div>

        <button
          onClick={onLeave}
          className="w-full mt-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950
            font-bold py-3 transition"
        >
          Back to start
        </button>
      </div>
    </div>
  );
}
