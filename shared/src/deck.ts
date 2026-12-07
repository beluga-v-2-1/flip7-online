import type { Card, NumberValue, PlusValue } from './types.js';

/**
 * Official 94-card Flip 7 deck:
 * 79 number cards (1x0, 1x1, 2x2, 3x3, 4x4, 5x5, 6x6, 7x7, 8x8, 9x9, 10x10, 11x11, 12x12),
 * 6 modifier cards (+2, +4, +6, +8, +10, x2),
 * 9 action cards (3x Freeze, 3x Flip Three, 3x Second Chance).
 */
export function createDeck(): Card[] {
  const counts: Record<number, number> = {
    0: 1, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5,
    6: 6, 7: 7, 8: 8, 9: 9, 10: 10, 11: 11, 12: 12,
  };
  const deck: Card[] = [];
  for (const [valueStr, count] of Object.entries(counts)) {
    const value = Number(valueStr) as NumberValue;
    for (let i = 0; i < count; i++) deck.push({ kind: 'number', value });
  }
  const plusValues: PlusValue[] = [2, 4, 6, 8, 10];
  for (const value of plusValues) deck.push({ kind: 'plus', value });
  deck.push({ kind: 'x2' });
  for (const action of ['freeze', 'flip3', 'secondChance'] as const) {
    for (let i = 0; i < 3; i++) deck.push({ kind: 'action', action });
  }
  return deck;
}

export function deckCounts() {
  const deck = createDeck();
  const numberCards = deck.filter((c) => c.kind === 'number').length;
  const modifiers = deck.filter((c) => c.kind === 'plus' || c.kind === 'x2').length;
  const actions = deck.filter((c) => c.kind === 'action').length;
  return { total: deck.length, numberCards, modifiers, actions };
}

export function cardLabel(card: Card): string {
  switch (card.kind) {
    case 'number': return String(card.value);
    case 'plus': return `+${card.value}`;
    case 'x2': return '×2';
    case 'action':
      if (card.action === 'freeze') return 'Freeze';
      if (card.action === 'flip3') return 'Flip Three';
      return 'Second Chance';
  }
}
