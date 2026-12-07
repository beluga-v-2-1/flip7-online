import type { GameState, PlayerState } from '@shared/types';
import { calcRoundScore } from '@shared/scoring';
import { StatusBadge } from './status';

interface Props {
  state: GameState;
  myId: string;
  onSelectTarget?: (targetId: string) => void;
}

const NUMBER_COLORS: Record<number, string> = {
  0: 'bg-slate-700 text-slate-100',
  1: 'bg-lime-600 text-white',
  2: 'bg-green-600 text-white',
  3: 'bg-emerald-600 text-white',
  4: 'bg-teal-600 text-white',
  5: 'bg-cyan-600 text-white',
  6: 'bg-sky-600 text-white',
  7: 'bg-blue-600 text-white',
  8: 'bg-indigo-600 text-white',
  9: 'bg-violet-600 text-white',
  10: 'bg-purple-600 text-white',
  11: 'bg-fuchsia-600 text-white',
  12: 'bg-rose-600 text-white',
};

function NumberCard({ value }: { value: number }) {
  return (
    <span
      className={`inline-flex items-center justify-center w-9 h-12 rounded-lg font-black text-lg
        shadow border border-white/10 tabular-nums ${NUMBER_COLORS[value] ?? 'bg-slate-700'}`}
    >
      {value}
    </span>
  );
}

function ModifierCard({ label, title }: { label: string; title: string }) {
  return (
    <span
      title={title}
      className="inline-flex items-center justify-center min-w-9 h-12 px-1 rounded-lg font-black text-base
        bg-slate-800 border border-dashed border-amber-400/60 text-amber-300"
    >
      {label}
    </span>
  );
}

export default function PlayerBoard({ state, myId, onSelectTarget }: Props) {
  const choosing = Boolean(onSelectTarget);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {state.players.map((p) => {
        const isTurn = state.phase === 'playing' && state.turnPlayerId === p.id;
        const isDealer = state.players[state.dealerIndex]?.id === p.id;
        const selectable = choosing && state.pendingAction?.eligibleTargets.includes(p.id);
        return (
          <div
            key={p.id}
            className={`rounded-2xl border p-3 transition ${
              isTurn
                ? 'border-amber-400/70 bg-amber-500/5 ring-1 ring-amber-400/30'
                : 'border-slate-800 bg-slate-900/70'
            } ${selectable ? 'cursor-pointer hover:border-emerald-400 hover:ring-2 hover:ring-emerald-400/50' : ''}`}
            onClick={selectable ? () => onSelectTarget?.(p.id) : undefined}
          >
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span
                className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-xs font-black text-slate-950"
                style={{ background: p.color }}
              >
                {p.name[0]?.toUpperCase()}
              </span>
              <span className={`font-bold text-sm ${p.id === myId ? 'text-amber-300' : ''}`}>
                {p.name}
              </span>
              {isDealer && (
                <span title="Dealer" className="text-xs" aria-label="Dealer">🎲</span>
              )}
              <span className="ml-auto flex items-center gap-1.5">
                <StatusBadge status={p.status} />
                <span className="text-xs font-bold tabular-nums text-slate-300">
                  {p.status === 'busted' ? '0' : calcRoundScore(p)} pts
                </span>
              </span>
            </div>

            {/* Number cards */}
            <div className="flex flex-wrap gap-1.5 min-h-12 items-center">
              {p.cards.length === 0 && (
                <span className="text-xs text-slate-600 italic self-center">
                  {p.status === 'busted' ? '— busted out —' : 'no cards yet'}
                </span>
              )}
              {p.cards.map((value) => (
                <NumberCard key={value} value={value} />
              ))}
            </div>

            {/* Modifiers + shield */}
            <div className="flex flex-wrap gap-1.5 mt-2 items-center">
              {p.plusModifiers.map((value, i) => (
                <ModifierCard key={i} label={`+${value}`} title={`+${value} modifier`} />
              ))}
              {p.hasX2 && <ModifierCard label="×2" title="×2 modifier (doubles number sum)" />}
              {p.hasSecondChance && (
                <span title="Second Chance: survives one duplicate number" className="text-lg" aria-label="Second Chance">
                  🛡️
                </span>
              )}
              {p.cards.length >= 6 && p.status === 'active' && (
                <span className="text-xs font-bold text-amber-300 animate-pulse">
                  {p.cards.length}/7 — one away from FLIP 7!
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
