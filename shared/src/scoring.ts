import type { PlayerState, PlusValue } from './types.js';

/**
 * Official scoring formula:
 *   (Sum of number cards × (2 if ×2 held else 1)) + Sum of +2..+10 modifiers + (15 if Flip 7)
 * Busted players always score 0.
 */
export function calcRoundScore(player: PlayerState): number {
  if (player.status === 'busted') return 0;
  const numberSum = player.cards.reduce<number>((a, b) => a + b, 0);
  const plusSum = player.plusModifiers.reduce<number>((a, b) => a + b, 0);
  const multiplier = player.hasX2 ? 2 : 1;
  const flip7Bonus = player.achievedFlip7 ? 15 : 0;
  return numberSum * multiplier + plusSum + flip7Bonus;
}

export function scoreBreakdown(player: PlayerState) {
  const numberSum = player.cards.reduce<number>((a, b) => a + b, 0);
  const plusSum = player.plusModifiers.reduce<number>((a, b) => a + b, 0);
  return {
    numbers: [...player.cards],
    numberSum,
    plusSum,
    x2: player.hasX2,
    flip7: player.achievedFlip7,
    busted: player.status === 'busted',
    roundScore: calcRoundScore(player),
  };
}
