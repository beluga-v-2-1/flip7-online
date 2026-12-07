import { useEffect, useRef } from 'react';
import type { LogEntry } from '@shared/types';

export default function Feed({ log }: { log: LogEntry[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const recent = log.slice(-40);

  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [log.length]);

  return (
    <section aria-label="Activity feed">
      <h2 className="text-[10px] uppercase tracking-widest text-slate-500 mb-1.5 px-1">Live feed</h2>
      <div
        ref={ref}
        className="thin-scroll h-28 overflow-y-auto rounded-2xl bg-slate-900/70 border border-slate-800
          px-3 py-2 space-y-1 text-xs text-slate-300"
      >
        {recent.map((entry, i) => (
          <p key={i} className="leading-snug">
            <span className="text-slate-600">R{entry.round} </span>
            {entry.text}
          </p>
        ))}
        {recent.length === 0 && <p className="text-slate-600 italic">Waiting for the first draw…</p>}
      </div>
    </section>
  );
}
