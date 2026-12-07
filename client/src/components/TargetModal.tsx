import type { GameState } from '@shared/types';

interface Props {
  state: GameState;
  onChoose: (targetId: string) => void;
}

/** Target selection for a Freeze / Flip Three the current player drew. */
export default function TargetModal({ state, onChoose }: Props) {
  const pending = state.pendingAction!;
  const isFreeze = pending.card.action === 'freeze';
  const eligible = state.players.filter((p) => pending.eligibleTargets.includes(p.id));

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl p-6">
        <div className="text-center mb-4">
          <div className="text-4xl mb-2">{isFreeze ? '❄️' : '🌀'}</div>
          <h2 className="text-xl font-black">
            You drew {isFreeze ? 'FREEZE' : 'FLIP THREE'}!
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            {isFreeze
              ? 'Pick a target. They bank their current points and are Frozen for the rest of the round.'
              : 'Pick a target. They must draw 3 cards one by one — busting or Flip 7 stops them early.'}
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
              <span className="ml-auto text-xs text-slate-400">
                {p.cards.length} numbers{p.hasSecondChance ? ' · 🛡️' : ''}
              </span>
            </button>
          ))}
        </div>

        <p className="text-center text-[11px] text-slate-500 mt-4">
          {eligible.length === 1 && eligible[0].id === pending.casterId
            ? 'You are the only active player — you must target yourself.'
            : 'Including yourself is allowed.'}
        </p>
      </div>
    </div>
  );
}
