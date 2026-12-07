import type { GameState } from '@shared/types';

interface Props {
  state: GameState;
  onChoose: (recipientId: string | null) => void;
}

/** The player drew a second Second Chance and must give it away (or discard). */
export default function GiveModal({ state, onChoose }: Props) {
  const pending = state.pendingGive!;
  const eligible = state.players.filter((p) => pending.eligibleRecipients.includes(p.id));

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl p-6">
        <div className="text-center mb-4">
          <div className="text-4xl mb-2">🛡️🛡️</div>
          <h2 className="text-xl font-black">A second Second Chance!</h2>
          <p className="text-sm text-slate-400 mt-1">
            You already hold one. Give this one to an active player without one — or discard it.
          </p>
        </div>

        <div className="space-y-2">
          {eligible.map((p) => (
            <button
              key={p.id}
              onClick={() => onChoose(p.id)}
              className="w-full flex items-center gap-3 rounded-xl bg-slate-800 hover:bg-slate-700
                border border-slate-700 px-4 py-3 transition"
            >
              <span
                className="w-8 h-8 rounded-full flex items-center justify-center font-black text-slate-950"
                style={{ background: p.color }}
              >
                {p.name[0]?.toUpperCase()}
              </span>
              <span className="font-bold">{p.name}</span>
              <span className="ml-auto text-xs text-slate-400">{p.cards.length} numbers</span>
            </button>
          ))}
        </div>

        <button
          onClick={() => onChoose(null)}
          disabled={!pending.discardOnly && eligible.length > 0}
          className="w-full mt-4 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-30
            font-semibold py-3 transition"
        >
          {pending.discardOnly ? 'Discard it (no eligible players)' : 'Discard it'}
        </button>
      </div>
    </div>
  );
}
