import { describe, it, expect } from 'vitest';
import {
  createGame, startGame, hit, stay, chooseTarget, chooseGive, nextRound,
  calcRoundScore, createDeck, seededRng, evaluateVictory,
  type GameState, type PlayerState, type Rng,
} from '../src/index.js';

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

const p = (s: GameState, id: string): PlayerState => {
  const found = s.players.find((x) => x.id === id);
  if (!found) throw new Error(`no player ${id}`);
  return found;
};

/** Resolve every pending target/give automatically until input is needed. */
function autoResolve(state: GameState, rng: Rng): GameState {
  let s = state;
  let guard = 0;
  while (guard++ < 500) {
    if (s.phase === 'pendingAction' && s.pendingAction) {
      s = chooseTarget(s, s.pendingAction.eligibleTargets[0], rng);
    } else if (s.phase === 'pendingGive' && s.pendingGive) {
      s = chooseGive(s, s.pendingGive.eligibleRecipients[0] ?? null, rng);
    } else {
      return s;
    }
  }
  return s;
}

function setup(seed: number, names: string[] = ['A', 'B', 'C']): { state: GameState; rng: Rng } {
  const rng = seededRng(seed);
  const seeds = names.map((name, i) => ({ id: `p${i}`, name, color: `c${i}` }));
  const state = autoResolve(startGame(createGame(seeds, 200, rng), rng), rng);
  return { state, rng };
}

/** Everyone stays until the round ends. */
function allStay(state: GameState, rng: Rng): GameState {
  let s = autoResolve(state, rng);
  let guard = 0;
  while (s.phase === 'playing' && guard++ < 200) s = stay(s, s.turnPlayerId!);
  return s;
}

/** Clear a player's round possessions (and status) for deterministic rigging. */
function resetRoundHand(state: GameState, id: string): void {
  const pl = p(state, id);
  pl.cards = [];
  pl.plusModifiers = [];
  pl.hasX2 = false;
  pl.hasSecondChance = false;
  pl.status = 'active';
  pl.achievedFlip7 = false;
}

/** Remove all copies of a number card from the draw pile. */
function removeAll(state: GameState, value: number): void {
  state.drawPile = state.drawPile.filter((c) => !(c.kind === 'number' && c.value === value));
}

function forceTurn(state: GameState, id: string): void {
  state.phase = 'playing';
  state.turnPlayerId = id;
}

// ---------------------------------------------------------------------------
// Scoring calculator
// ---------------------------------------------------------------------------

describe('scoring calculator', () => {
  const base = createGame(
    [{ id: 'a', name: 'A', color: 'r' }, { id: 'b', name: 'B', color: 'b' }],
    200,
    seededRng(1),
  ).players[0];

  const mk = (over: Partial<PlayerState>): PlayerState => ({ ...base, ...over });

  it('x2 doubles the number sum but NOT the +modifiers (order of operations)', () => {
    const pl = mk({ cards: [2, 4], plusModifiers: [10], hasX2: true });
    expect(calcRoundScore(pl)).toBe(22); // (2+4)*2 + 10
  });

  it('without x2: number sum + modifiers', () => {
    const pl = mk({ cards: [2, 4], plusModifiers: [10], hasX2: false });
    expect(calcRoundScore(pl)).toBe(16);
  });

  it('adds the +15 Flip 7 bonus; the 0 card counts as a unique number', () => {
    const pl = mk({ cards: [0, 1, 2, 3, 4, 5, 6], achievedFlip7: true });
    expect(pl.cards.length).toBe(7);
    expect(calcRoundScore(pl)).toBe(36); // 21 + 15
  });

  it('combines x2, modifiers and the Flip 7 bonus correctly', () => {
    const pl = mk({
      cards: [0, 1, 2, 3, 4, 5, 6], plusModifiers: [6, 8], hasX2: true, achievedFlip7: true,
    });
    expect(calcRoundScore(pl)).toBe(71); // 21*2 + 14 + 15
  });

  it('bust override: busted players score 0 regardless of held cards', () => {
    const pl = mk({ cards: [10, 11, 12], plusModifiers: [10], hasX2: true, status: 'busted' });
    expect(calcRoundScore(pl)).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Deck
// ---------------------------------------------------------------------------

describe('official 94-card deck', () => {
  it('has 79 numbers, 6 modifiers, 9 action cards (94 total)', () => {
    const deck = createDeck();
    expect(deck.length).toBe(94);
    const values = deck.filter((c) => c.kind === 'number').map((c) => (c as { value: number }).value);
    const expected: [number, number][] = [
      [0, 1], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7],
      [8, 8], [9, 9], [10, 10], [11, 11], [12, 12],
    ];
    for (const [value, count] of expected) {
      expect(values.filter((v) => v === value).length).toBe(count);
    }
    expect(deck.filter((c) => c.kind === 'plus').length).toBe(5);
    expect(deck.filter((c) => c.kind === 'x2').length).toBe(1);
    const actions = deck.filter((c) => c.kind === 'action');
    expect(actions.length).toBe(9);
    expect(actions.filter((c) => c.action === 'freeze').length).toBe(3);
    expect(actions.filter((c) => c.action === 'flip3').length).toBe(3);
    expect(actions.filter((c) => c.action === 'secondChance').length).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// Round flow
// ---------------------------------------------------------------------------

describe('round flow', () => {
  it('deals exactly one card to each player at round start', () => {
    const { state } = setup(42);
    for (const pl of state.players) {
      const possessions = pl.cards.length + pl.plusModifiers.length
        + (pl.hasX2 ? 1 : 0) + (pl.hasSecondChance ? 1 : 0);
      expect(possessions).toBe(1);
    }
  });

  it('a round ends when everyone stays; scores accumulate; the dealer rotates', () => {
    const { state, rng } = setup(7);
    const after = allStay(state, rng);
    expect(after.phase).toBe('roundEnd');
    const prevDealer = after.dealerIndex;
    const next = nextRound(after, rng);
    expect(next.roundNumber).toBe(2);
    expect(next.dealerIndex).toBe((prevDealer + 1) % next.players.length);
    expect(next.phase).not.toBe('roundEnd');
  });

  it('a duplicate number busts the player: 0 points, cards discarded, sits out', () => {
    const { state, rng } = setup(11, ['A', 'B']);
    resetRoundHand(state, 'p0');
    state.players[0].cards = [3];
    removeAll(state, 3);
    state.drawPile.unshift({ kind: 'number', value: 3 });
    forceTurn(state, 'p0');
    const after = hit(state, rng);
    const hero = p(after, 'p0');
    expect(hero.status).toBe('busted');
    expect(hero.cards).toEqual([]);
    expect(hero.roundScore).toBe(0);
    expect(after.phase).toBe('playing'); // others continue
    const done = allStay(after, rng);
    const entry = done.lastSummary!.entries.find((e) => e.playerId === 'p0')!;
    expect(entry.roundScore).toBe(0);
    expect(entry.busted).toBe(true);
  });

  it('FLIP 7 ends the round immediately with the +15 bonus', () => {
    const { state, rng } = setup(3, ['A', 'B']);
    resetRoundHand(state, 'p0');
    state.players[0].cards = [0, 1, 2, 3, 4, 5];
    removeAll(state, 9);
    state.drawPile.unshift({ kind: 'number', value: 9 });
    forceTurn(state, 'p0');
    const after = hit(state, rng);
    const hero = p(after, 'p0');
    expect(hero.status).toBe('flip7');
    expect(hero.achievedFlip7).toBe(true);
    expect(after.phase).toBe('roundEnd');
    const entry = after.lastSummary!.entries.find((e) => e.playerId === 'p0')!;
    expect(entry.roundScore).toBe(39); // 0+1+2+3+4+5+9 = 24, +15
  });

  it('reshuffles the discard pile when the draw pile runs out', () => {
    const { state, rng } = setup(19, ['A', 'B']);
    // drain the draw pile, leave discards
    state.drawPile = [];
    state.discardPile = [
      { kind: 'number', value: 8 },
      { kind: 'number', value: 2 },
    ];
    resetRoundHand(state, 'p0');
    state.players[0].cards = [5];
    forceTurn(state, 'p0');
    const after = hit(state, rng);
    const hero = p(after, 'p0');
    expect(hero.status).not.toBe('busted'); // drew 8 or 2, unique vs 5
    expect(state.drawPile.length + 2).toBeGreaterThan(0);
    expect(after.log.some((l) => l.text.includes('reshuffled'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Action cards
// ---------------------------------------------------------------------------

describe('action cards', () => {
  it('freeze banks the target and marks them frozen (skipped for their turn)', () => {
    const { state, rng } = setup(5, ['A', 'B', 'C']);
    resetRoundHand(state, 'p0');
    state.drawPile.unshift({ kind: 'action', action: 'freeze' });
    forceTurn(state, 'p0');
    const afterHit = hit(state, rng);
    expect(afterHit.phase).toBe('pendingAction');
    expect(afterHit.pendingAction!.casterId).toBe('p0');
    expect(afterHit.pendingAction!.card.action).toBe('freeze');
    const after = chooseTarget(afterHit, 'p1', rng);
    expect(p(after, 'p1').status).toBe('frozen');
    expect(after.phase).toBe('playing');
    expect(after.turnPlayerId).toBe('p2'); // p1 skipped
  });

  it('freeze with a sole active player must self-target', () => {
    const { state, rng } = setup(5, ['A', 'B']);
    p(state, 'p1').status = 'stayed';
    resetRoundHand(state, 'p0');
    state.drawPile.unshift({ kind: 'action', action: 'freeze' });
    forceTurn(state, 'p0');
    const afterHit = hit(state, rng);
    expect(afterHit.pendingAction!.eligibleTargets).toEqual(['p0']);
    const after = chooseTarget(afterHit, 'p0', rng);
    expect(p(after, 'p0').status).toBe('frozen');
    expect(after.phase).toBe('roundEnd'); // no active players remain
  });

  it('flip three draws 3 cards for the target and chains a queued freeze afterwards', () => {
    const { state, rng } = setup(9, ['A', 'B', 'C']);
    for (const id of ['p0', 'p1', 'p2']) resetRoundHand(state, id);
    state.drawPile = [
      { kind: 'action', action: 'flip3' },
      { kind: 'number', value: 1 },
      { kind: 'number', value: 2 },
      { kind: 'action', action: 'freeze' }, // drawn as the 3rd card -> queued
      ...state.drawPile,
    ] as typeof state.drawPile;
    forceTurn(state, 'p0');
    const afterHit = hit(state, rng);
    expect(afterHit.phase).toBe('pendingAction');
    let after = chooseTarget(afterHit, 'p1', rng);
    // 3 draws: 1, 2, freeze(queued). No target pause for the freeze until done.
    expect(p(after, 'p1').cards).toEqual([1, 2]);
    expect(after.activeFlip3).toBeNull();
    expect(after.phase).toBe('pendingAction'); // queued freeze needs a target
    expect(after.pendingAction!.casterId).toBe('p1'); // p1 drew it
    expect(after.pendingAction!.card.action).toBe('freeze');
    after = chooseTarget(after, 'p2', rng);
    expect(p(after, 'p2').status).toBe('frozen');
    // original caster was p0 -> turn passes to the next active player after p0
    expect(after.phase).toBe('playing');
    expect(after.turnPlayerId).toBe('p1');
  });

  it('flip three stops early on a bust', () => {
    const { state, rng } = setup(29, ['A', 'B', 'C']);
    for (const id of ['p0', 'p1', 'p2']) resetRoundHand(state, id);
    state.players[1].cards = [4];
    state.drawPile = [
      { kind: 'action', action: 'flip3' },
      { kind: 'number', value: 4 }, // duplicate of held 4 -> bust
      { kind: 'number', value: 6 },
      { kind: 'number', value: 7 },
      ...state.drawPile,
    ] as typeof state.drawPile;
    forceTurn(state, 'p0');
    const afterHit = hit(state, rng);
    const after = chooseTarget(afterHit, 'p1', rng);
    expect(p(after, 'p1').status).toBe('busted');
    expect(p(after, 'p1').cards).toEqual([]);
    expect(after.phase).toBe('playing');
  });

  it('second chance saves one duplicate, then is consumed', () => {
    const { state, rng } = setup(13, ['A', 'B']);
    resetRoundHand(state, 'p0');
    state.players[0].cards = [3];
    state.players[0].hasSecondChance = true;
    removeAll(state, 3);
    state.drawPile.unshift({ kind: 'number', value: 3 });
    forceTurn(state, 'p0');

    const saved = hit(state, rng);
    const hero = p(saved, 'p0');
    expect(hero.status).toBe('active');
    expect(hero.hasSecondChance).toBe(false);
    expect(hero.cards).toEqual([3]);

    // now another duplicate busts
    removeAll(saved, 3);
    saved.drawPile.unshift({ kind: 'number', value: 3 });
    forceTurn(saved, 'p0');
    const busted = hit(saved, rng);
    expect(p(busted, 'p0').status).toBe('busted');
  });

  it('a second Second Chance is given away, or discarded when nobody is eligible', () => {
    const { state, rng } = setup(17, ['A', 'B', 'C']);
    resetRoundHand(state, 'p0');
    state.players[0].hasSecondChance = true;
    state.drawPile.unshift({ kind: 'action', action: 'secondChance' });
    forceTurn(state, 'p0');
    const afterHit = hit(state, rng);
    expect(afterHit.phase).toBe('pendingGive');
    expect(afterHit.pendingGive!.eligibleRecipients).toEqual(['p1', 'p2']);
    const afterGive = chooseGive(afterHit, 'p2', rng);
    expect(p(afterGive, 'p2').hasSecondChance).toBe(true);
    expect(p(afterGive, 'p0').hasSecondChance).toBe(true);

    // nobody eligible -> discard only
    p(afterGive, 'p1').hasSecondChance = true;
    resetRoundHand(afterGive, 'p0');
    afterGive.players[0].hasSecondChance = true;
    afterGive.drawPile.unshift({ kind: 'action', action: 'secondChance' });
    forceTurn(afterGive, 'p0');
    const hit2 = hit(afterGive, rng);
    expect(hit2.phase).toBe('pendingGive');
    expect(hit2.pendingGive!.discardOnly).toBe(true);
    const afterDiscard = chooseGive(hit2, null, rng);
    expect(afterDiscard.players.filter((x) => x.hasSecondChance).length).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// Victory / tiebreakers
// ---------------------------------------------------------------------------

describe('victory and tiebreakers', () => {
  it('evaluateVictory: unique leader at/above target wins', () => {
    const res = evaluateVictory(
      [{ id: 'a', totalScore: 210 }, { id: 'b', totalScore: 195 }],
      200,
    );
    expect(res.winnerId).toBe('a');
    expect(res.tiebreak).toBe(false);
  });

  it('evaluateVictory: a tie at the top (>= target) forces a tiebreaker', () => {
    const res = evaluateVictory(
      [{ id: 'a', totalScore: 200 }, { id: 'b', totalScore: 200 }, { id: 'c', totalScore: 150 }],
      200,
    );
    expect(res.winnerId).toBeNull();
    expect(res.tiebreak).toBe(true);
  });

  it('evaluateVictory: nobody at target yet -> no winner, no tiebreak', () => {
    const res = evaluateVictory(
      [{ id: 'a', totalScore: 190 }, { id: 'b', totalScore: 195 }],
      200,
    );
    expect(res.winnerId).toBeNull();
    expect(res.tiebreak).toBe(false);
  });

  it('a full game terminates with a winner within a bounded number of rounds', () => {
    const rng = seededRng(23);
    const seeds = ['A', 'B', 'C'].map((name, i) => ({ id: `p${i}`, name, color: `c${i}` }));
    let state = startGame(createGame(seeds, 30, rng), rng); // low target for a quick game
    let rounds = 0;
    while (state.phase !== 'gameOver' && rounds < 50) {
      if (state.phase === 'roundEnd') {
        state = nextRound(state, rng);
      } else if (state.phase === 'playing' && state.turnPlayerId) {
        // press-your-luck: hit below 5 uniques, stay at 5+
        const me = p(state, state.turnPlayerId);
        state = me.cards.length >= 5
          ? stay(state, me.id)
          : hit(state, rng);
      } else {
        state = autoResolve(state, rng);
      }
      if (state.phase === 'roundEnd') rounds += 1;
    }
    expect(state.phase).toBe('gameOver');
    expect(state.winnerId).not.toBeNull();
    const winner = p(state, state.winnerId!);
    expect(winner.totalScore).toBeGreaterThanOrEqual(30);
    // winner has the (tied-)highest total
    const top = Math.max(...state.players.map((x) => x.totalScore));
    expect(winner.totalScore).toBe(top);
  });
});
