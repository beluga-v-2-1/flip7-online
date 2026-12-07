import { deckCounts } from '@shared/deck';

const counts = deckCounts();

export default function RulesModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl
        max-h-[85dvh] overflow-y-auto thin-scroll p-6">
        <div className="flex items-start justify-between mb-4">
          <h2 className="text-xl font-black">How to play Flip 7</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl leading-none">×</button>
        </div>

        <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
          <section>
            <h3 className="font-bold text-slate-100 mb-1">Goal</h3>
            <p>
              Take turns <b>HIT</b>ting to draw cards and grow your score, or <b>STAY</b> to bank it.
              Draw a number you already hold and you <b>bust</b> (0 points this round).
              Hold <b>7 unique numbers</b> to achieve <b>FLIP 7</b> for a +15 bonus — instantly ending the round.
              First to the target score (default 200) with the highest total wins.
            </p>
          </section>

          <section>
            <h3 className="font-bold text-slate-100 mb-1">Scoring</h3>
            <p className="font-mono text-xs bg-slate-800 rounded-lg p-3">
              Round Score = (sum of numbers × (2 if ×2 held)) + sum of +2…+10 modifiers + (15 if Flip 7)
            </p>
            <p>The 0 card counts as a unique number but adds 0 points. Busted players score 0.</p>
          </section>

          <section>
            <h3 className="font-bold text-slate-100 mb-1">Deck — {counts.total} cards</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>{counts.numberCards} number cards: one 0, one 1, two 2s … twelve 12s</li>
              <li>6 modifiers: +2, +4, +6, +8, +10, ×2 (never cause a bust)</li>
              <li>9 action cards: 3× Freeze, 3× Flip Three, 3× Second Chance</li>
            </ul>
            <p className="mt-1">When the draw pile runs out mid-round, the discard pile is reshuffled into it.</p>
          </section>

          <section>
            <h3 className="font-bold text-slate-100 mb-1">Action cards</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li><b>❄️ Freeze</b> — target any active player (yourself if you're the only one). They immediately bank their current points and are Frozen for the round.</li>
              <li><b>🌀 Flip Three</b> — target any active player (yourself allowed). They must draw 3 cards one by one, stopping on a bust or Flip 7. Freeze / Flip Three drawn during these draws queue up and resolve after; a Second Chance applies immediately.</li>
              <li><b>🛡️ Second Chance</b> — survives one duplicate number (both are then discarded). Max 1 per player; a second one drawn must be given to an eligible active player or discarded.</li>
            </ul>
          </section>

          <section>
            <h3 className="font-bold text-slate-100 mb-1">Rounds</h3>
            <p>
              The dealer rotates each round and deals one card to each player (pausing to resolve any action card).
              A round ends on a Flip 7 or when no Active players remain. Ties at/above the target force a tiebreaker round.
            </p>
          </section>

          <button
            onClick={onClose}
            className="w-full mt-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950
              font-bold py-3 transition"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
