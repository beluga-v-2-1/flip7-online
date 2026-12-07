import type { PlayerState } from '@shared/types';

export const STATUS_STYLES: Record<PlayerState['status'], string> = {
  active: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  stayed: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  frozen: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  busted: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  flip7: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
};

export const STATUS_LABELS: Record<PlayerState['status'], string> = {
  active: 'Active', stayed: 'Stayed', frozen: 'Frozen', busted: 'Busted', flip7: 'FLIP 7',
};

export function StatusBadge({ status }: { status: PlayerState['status'] }) {
  return (
    <span className={`text-[10px] uppercase font-bold tracking-wide border rounded-full px-2 py-0.5 ${STATUS_STYLES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}
