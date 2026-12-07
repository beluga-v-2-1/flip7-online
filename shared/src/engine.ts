import { createDeck, cardLabel } from './deck.js';
import { shuffle, randomRng } from './rng.js';
import { calcRoundScore } from './scoring.js';
import type {
  Card, GameState, LogEntry, PlayerState, Rng, RoundSummary,
} from './types.js';

/**
 * Pure, deterministic rules engine for Flip 7.
 *
 * Every public function takes a state (plus RNG where needed) and returns a
 * NEW state; the input is never mutated. The server is the only runtime
 * caller; tests call these directly with a seeded RNG for determinism.
 *
 * Flow control ("pump"): after any action, the engine drives itself forward
 * (dealing cards, resolving Flip Three draws, draining the action queue)
 * until it needs human input (HIT/STAY, a target choice, or a Second Chance
 * give-away) or the round ends.
 */

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

function clone(state: GameState): GameState {
  return structuredClone(state);
}

function log(state: GameState, text: string): void {
  const entry: LogEntry = { round: state.roundNumber, text };
  state.log.push(entry);
  if (state.log.length > 200) state.log.splice(0, state.log.length - 200);
}

function playerById(state: GameState, id: string): PlayerState | undefined {
  return state.players.find((p) => p.id === id);
}

function activePlayers(state: GameState): PlayerState[] {
  return state.players.filter((p) => p.status === 'active');
}

function nameOf(state: GameState, id: string): string {
  return playerById(state, id)?.name ?? 'Unknown';
}

function allCardsInPlay(state: GameState): Card[] {
  const cards: Card[] = [];
  for (const p of state.players) {
    for (const value of p.cards) cards.push({ kind: 'number', value: value as import('./types.js').NumberValue });
    for (const value of p.plusModifiers) cards.push({ kind: 'plus', value });
    if (p.hasX2) cards.push({ kind: 'x2' });
    if (p.hasSecondChance) cards.push({ kind: 'action', action: 'secondChance' });
  }
  return cards;
}

/** Draw the top card, reshuffling the discard pile when the draw pile runs out. */
function drawCard(state: GameState, rng: Rng): Card | null {
  if (state.drawPile.length === 0 && state.discardPile.length > 0) {
    state.drawPile = shuffle(state.discardPile, rng);
    state.discardPile = [];
    log(state, '♻️ Draw pile ran out — discard pile reshuffled into a new draw pile.');
  }
  return state.drawPile.shift() ?? null;
}

// ---------------------------------------------------------------------------
// game creation / round lifecycle
// ---------------------------------------------------------------------------

export interface PlayerSeed {
  id: string;
  name: string;
  color: string;
}

export function createGame(seeds: PlayerSeed[], targetScore: number, rng: Rng = randomRng()): GameState {
  if (seeds.length < 2) throw new Error('Flip 7 needs at least 2 players.');
  const players: PlayerState[] = seeds.map((s) => ({
    id: s.id,
    name: s.name,
    color: s.color,
    totalScore: 0,
    cards: [],
    plusModifiers: [],
    hasX2: false,
    hasSecondChance: false,
    status: 'active',
    achievedFlip7: false,
    roundScore: 0,
  }));
  return {
    phase: 'lobby',
    players,
    dealerIndex: Math.floor(rng() * players.length),
    roundNumber: 0,
    targetScore,
    drawPile: [],
    discardPile: [],
    dealCursor: 0,
    turnPlayerId: null,
    turnDeadline: null,
    pendingAction: null,
    pendingGive: null,
    activeFlip3: null,
    actionQueue: [],
    finalResume: null,
    lastSummary: null,
    winnerId: null,
    tiebreakNeeded: false,
    log: [],
  };
}

/** Start the next round: rotate dealer, reset hands, shuffle, deal. */
export function startRound(state: GameState, rng: Rng): GameState {
  const s = clone(state);
  s.roundNumber += 1;
  if (s.roundNumber > 1) s.dealerIndex = (s.dealerIndex + 1) % s.players.length;
  const pile = [...s.drawPile, ...s.discardPile, ...allCardsInPlay(s)];
  if (pile.length === 0) pile.push(...createDeck());
  s.drawPile = shuffle(pile, rng);
  s.discardPile = [];
  for (const p of s.players) {
    p.cards = [];
    p.plusModifiers = [];
    p.hasX2 = false;
    p.hasSecondChance = false;
    p.status = 'active';
    p.achievedFlip7 = false;
    p.roundScore = 0;
  }
  s.phase = 'dealing';
  s.dealCursor = 0;
  s.turnPlayerId = null;
  s.pendingAction = null;
  s.pendingGive = null;
  s.activeFlip3 = null;
  s.actionQueue = [];
  s.finalResume = null;
  log(s, `— Round ${s.roundNumber} — Dealer: ${s.players[s.dealerIndex].name} —`);
  return pump(s, rng);
}

export function startGame(state: GameState, rng: Rng): GameState {
  if (state.players.length < 2) throw new Error('Need at least 2 players.');
  return startRound(clone(state), rng);
}

function dealOrder(state: GameState): PlayerState[] {
  const n = state.players.length;
  const order: PlayerState[] = [];
  for (let i = 1; i <= n; i++) order.push(state.players[(state.dealerIndex + i) % n]);
  return order;
}

// ---------------------------------------------------------------------------
// the pump
// ---------------------------------------------------------------------------

function pump(state: GameState, rng: Rng): GameState {
  for (let guard = 0; guard < 100000; guard++) {
    if (state.phase === 'roundEnd' || state.phase === 'gameOver') return state;
    if (state.pendingGive) { state.phase = 'pendingGive'; return state; }
    if (state.pendingAction) { state.phase = 'pendingAction'; return state; }

    if (state.activeFlip3) {
      const outcome = stepFlip3(state, rng);
      if (outcome === 'finished') {
        for (const card of state.activeFlip3.queue) {
          state.actionQueue.push({ casterId: state.activeFlip3.targetId, card: card as Card & { kind: 'action' } });
        }
        state.activeFlip3 = null;
      }
      continue; // 'paused' also just re-enters the loop; pendings handled above
    }

    if (state.actionQueue.length > 0) {
      const next = state.actionQueue.shift()!;
      const caster = playerById(state, next.casterId);
      const eligible = activePlayers(state).map((p) => p.id);
      if (caster && caster.status !== 'busted' && eligible.length > 0) {
        state.pendingAction = {
          casterId: next.casterId,
          casterName: caster.name,
          card: next.card,
          eligibleTargets: eligible,
        };
      } else {
        log(state, `${cardLabel(next.card)} from ${nameOf(state, next.casterId)} fizzles — no valid targets.`);
        state.discardPile.push(next.card);
      }
      continue;
    }

    if (state.finalResume) {
      const resume = state.finalResume;
      state.finalResume = null;
      if (resume.kind === 'turn') {
        advanceTurn(state, resume.playerId);
      } else {
        state.phase = 'dealing';
      }
      continue;
    }

    if (state.phase === 'dealing') {
      const finished = dealStep(state, rng);
      if (finished) {
        const first = firstActiveAfterDealer(state);
        if (!first) { endRound(state, 'Everyone busted during the initial deal!'); continue; }
        state.turnPlayerId = first.id;
        state.phase = 'playing';
        log(state, `▶️ ${first.name}'s turn.`);
      }
      continue;
    }

    // Nothing pending: waiting for the current player's HIT/STAY.
    return state;
  }
  return state;
}

/** Deal one card to the next player. Returns true when the whole deal is done. */
function dealStep(state: GameState, rng: Rng): boolean {
  const order = dealOrder(state);
  if (state.dealCursor >= order.length) return true;
  const target = order[state.dealCursor];
  state.dealCursor += 1;
  const card = drawCard(state, rng);
  if (!card) { endRound(state, 'No cards left to deal.'); return true; }
  const result = applyCardToPlayer(state, target, card, 'deal');
  if (result === 'flip7') return true; // endRound already ran
  if (result === 'pendingAction' || result === 'pendingGive') {
    state.finalResume = { kind: 'deal' };
  }
  return state.dealCursor >= order.length && !state.pendingAction && !state.pendingGive;
}

function firstActiveAfterDealer(state: GameState): PlayerState | null {
  const n = state.players.length;
  for (let i = 1; i <= n; i++) {
    const p = state.players[(state.dealerIndex + i) % n];
    if (p.status === 'active') return p;
  }
  return null;
}

function advanceTurn(state: GameState, fromId: string): void {
  const n = state.players.length;
  const fromIdx = state.players.findIndex((p) => p.id === fromId);
  if (fromIdx === -1) { endRound(state, 'Turn player vanished.'); return; }
  for (let i = 1; i <= n; i++) {
    const p = state.players[(fromIdx + i) % n];
    if (p.status === 'active') {
      state.turnPlayerId = p.id;
      state.phase = 'playing';
      log(state, `▶️ ${p.name}'s turn.`);
      return;
    }
  }
  state.turnPlayerId = null;
  endRound(state, 'No active players remain — round over.');
}

// ---------------------------------------------------------------------------
// applying a drawn card
// ---------------------------------------------------------------------------

type CardResult = 'ok' | 'flip7' | 'bust' | 'pendingGive' | 'pendingAction' | 'roundEnd';

function applyCardToPlayer(
  state: GameState,
  player: PlayerState,
  card: Card,
  context: 'deal' | 'turn' | 'flip3',
): CardResult {
  switch (card.kind) {
    case 'number': {
      if (player.cards.includes(card.value)) {
        if (player.hasSecondChance) {
          player.hasSecondChance = false;
          state.discardPile.push({ kind: 'action', action: 'secondChance' }, card);
          log(state, `🛡️ ${player.name} drew a duplicate ${card.value} — Second Chance saves them!`);
          return 'ok';
        }
        bustPlayer(state, player, card);
        return 'bust';
      }
      player.cards.push(card.value);
      if (player.cards.length === 7) {
        player.status = 'flip7';
        player.achievedFlip7 = true;
        log(state, `🎯 FLIP 7! ${player.name} holds 7 unique numbers!`);
        endRound(state, `FLIP 7 by ${player.name}!`);
        return 'flip7';
      }
      if (context === 'turn' || context === 'flip3') log(state, `${player.name} drew ${card.value}.`);
      return 'ok';
    }
    case 'plus': {
      player.plusModifiers.push(card.value);
      log(state, `${player.name} drew +${card.value}.`);
      return 'ok';
    }
    case 'x2': {
      player.hasX2 = true;
      log(state, `${player.name} drew ×2.`);
      return 'ok';
    }
    case 'action': {
      if (card.action === 'secondChance') {
        if (!player.hasSecondChance) {
          player.hasSecondChance = true;
          log(state, `🛡️ ${player.name} drew Second Chance.`);
          return 'ok';
        }
        const eligible = activePlayers(state)
          .filter((p) => p.id !== player.id && !p.hasSecondChance)
          .map((p) => p.id);
        state.pendingGive = {
          playerId: player.id,
          playerName: player.name,
          eligibleRecipients: eligible,
          discardOnly: eligible.length === 0,
        };
        log(state, `${player.name} drew a SECOND Second Chance and must give it away or discard it.`);
        return 'pendingGive';
      }
      const eligible = activePlayers(state).map((p) => p.id);
      if (eligible.length === 0) {
        state.discardPile.push(card);
        return 'ok';
      }
      state.pendingAction = {
        casterId: player.id,
        casterName: player.name,
        card,
        eligibleTargets: eligible,
      };
      return 'pendingAction';
    }
  }
}

function bustPlayer(state: GameState, player: PlayerState, dupCard: Card): void {
  const dupValue = dupCard.kind === 'number' ? dupCard.value : '?';
  log(state, `💥 ${player.name} drew a duplicate ${dupValue} and BUSTS! (0 points this round)`);
  for (const value of player.cards) state.discardPile.push({ kind: 'number', value: value as import('./types.js').NumberValue });
  for (const value of player.plusModifiers) state.discardPile.push({ kind: 'plus', value });
  if (player.hasX2) state.discardPile.push({ kind: 'x2' });
  if (player.hasSecondChance) state.discardPile.push({ kind: 'action', action: 'secondChance' });
  state.discardPile.push(dupCard);
  player.cards = [];
  player.plusModifiers = [];
  player.hasX2 = false;
  player.hasSecondChance = false;
  player.status = 'busted';
  player.roundScore = 0;
}

// ---------------------------------------------------------------------------
// Flip Three
// ---------------------------------------------------------------------------

/**
 * Perform ONE draw of an in-progress Flip Three. Returns:
 *  - 'paused'   more draws remain (or a pending choice was raised)
 *  - 'finished' the 3 draws are done (or stopped early: bust / no cards)
 *  - 'roundEnd' Flip 7 ended the round
 */
function stepFlip3(state: GameState, rng: Rng): 'paused' | 'finished' | 'roundEnd' {
  const ctx = state.activeFlip3!;
  const target = playerById(state, ctx.targetId);
  if (!target || target.status !== 'active') {
    log(state, `Flip Three fizzles — ${nameOf(state, ctx.targetId)} is no longer active.`);
    return 'finished';
  }
  if (ctx.remaining <= 0) return 'finished';
  const card = drawCard(state, rng);
  if (!card) { log(state, 'No cards left to draw.'); return 'finished'; }
  ctx.remaining -= 1;
  ctx.drawnSoFar.push(card);
  const result = applyCardToPlayer(state, target, card, 'flip3');
  if (result === 'flip7') return 'roundEnd';
  if (result === 'bust') return 'finished';
  if (result === 'pendingGive') return 'paused'; // pump pauses; flip3 resumes after
  if (result === 'pendingAction') {
    // A Freeze / Flip Three drawn during the 3 draws: queue it to resolve
    // AFTER the 3 cards finish — do not pause for a target now.
    if (card.kind === 'action' && (card.action === 'freeze' || card.action === 'flip3')) {
      ctx.queue.push(card);
      state.pendingAction = null;
    }
  }
  if (ctx.remaining <= 0) return 'finished';
  return 'paused';
}

// ---------------------------------------------------------------------------
// public actions
// ---------------------------------------------------------------------------

/** HIT: the current turn player draws a card. */
export function hit(state: GameState, rng: Rng): GameState {
  if (state.phase !== 'playing' || !state.turnPlayerId) return state;
  const s = clone(state);
  if (!s.turnPlayerId) return s;
  const player = playerById(s, s.turnPlayerId);
  if (!player || player.status !== 'active') { advanceTurn(s, s.turnPlayerId); return s; }
  const card = drawCard(s, rng);
  if (!card) { endRound(s, 'The deck ran dry.'); return s; }
  const result = applyCardToPlayer(s, player, card, 'turn');
  switch (result) {
    case 'flip7':
    case 'roundEnd':
      return s;
    case 'bust':
      advanceTurn(s, player.id);
      return s;
    case 'pendingAction':
    case 'pendingGive':
      s.finalResume = { kind: 'turn', playerId: player.id };
      return pump(s, rng);
    default:
      advanceTurn(s, player.id);
      return s;
  }
}

/** STAY: bank the current round score and sit out. */
export function stay(state: GameState, playerId: string): GameState {
  if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return state;
  const s = clone(state);
  const player = playerById(s, playerId);
  if (!player || player.status !== 'active') return state;
  player.status = 'stayed';
  log(s, `✋ ${player.name} STAYS — ${calcRoundScore(player)} points banked.`);
  advanceTurn(s, playerId);
  return s;
}

/** Resolve a pending Freeze / Flip Three by choosing its target. */
export function chooseTarget(state: GameState, targetId: string, rng: Rng): GameState {
  const pending = state.pendingAction;
  if (!pending) return state;
  if (!pending.eligibleTargets.includes(targetId)) return state;
  const s = clone(state);
  const casterName = nameOf(s, pending.casterId);
  const card = s.pendingAction!.card;
  s.pendingAction = null;
  const target = playerById(s, targetId);
  if (!target || target.status !== 'active') { log(s, 'Target is no longer active.'); return pump(s, rng); }

  if (card.action === 'freeze') {
    target.status = 'frozen';
    s.discardPile.push(card);
    log(s, `❄️ ${casterName} FROZE ${target.name} — ${calcRoundScore(target)} points banked.`);
    return pump(s, rng);
  }

  // Flip Three
  s.discardPile.push(card);
  log(s, `🌀 ${casterName} plays FLIP THREE on ${target.name}!`);
  s.activeFlip3 = { targetId, remaining: 3, drawnSoFar: [], queue: [] };
  return pump(s, rng);
}

/** Resolve a pending extra Second Chance (null = discard it). */
export function chooseGive(state: GameState, recipientId: string | null, rng: Rng): GameState {
  const pending = state.pendingGive;
  if (!pending) return state;
  const s = clone(state);
  s.pendingGive = null;
  const card: Card = { kind: 'action', action: 'secondChance' };
  if (recipientId !== null && pending.eligibleRecipients.includes(recipientId)) {
    const recipient = playerById(s, recipientId);
    if (recipient && !recipient.hasSecondChance) {
      recipient.hasSecondChance = true;
      log(s, `🛡️ ${pending.playerName} gives the extra Second Chance to ${recipient.name}.`);
    } else {
      s.discardPile.push(card);
    }
  } else {
    s.discardPile.push(card);
    log(s, `🛡️ ${pending.playerName} discards the extra Second Chance (no eligible players).`);
  }
  return pump(s, rng);
}

/** Deal the next round (from the Round Summary modal). */
export function nextRound(state: GameState, rng: Rng): GameState {
  if (state.phase !== 'roundEnd') return state;
  return startRound(state, rng);
}

// ---------------------------------------------------------------------------
// round end / scoring / victory
// ---------------------------------------------------------------------------

/** Pure victory evaluation: highest total among players at/above target. */
export function evaluateVictory(
  players: { id: string; totalScore: number }[],
  targetScore: number,
): { winnerId: string | null; tiebreak: boolean } {
  const reached = players.filter((p) => p.totalScore >= targetScore);
  if (reached.length === 0) return { winnerId: null, tiebreak: false };
  const top = Math.max(...reached.map((p) => p.totalScore));
  const leaders = reached.filter((p) => p.totalScore === top);
  if (leaders.length === 1) return { winnerId: leaders[0].id, tiebreak: false };
  return { winnerId: null, tiebreak: true }; // tie at the top -> tiebreaker round
}

function endRound(state: GameState, reason: string): void {
  if (state.phase === 'roundEnd' || state.phase === 'gameOver') return;
  const entries = state.players.map((p) => {
    const score = calcRoundScore(p);
    p.roundScore = score;
    p.totalScore += score;
    return {
      playerId: p.id,
      name: p.name,
      numbers: [...p.cards],
      numberSum: p.cards.reduce<number>((a, b) => a + b, 0),
      plusSum: p.plusModifiers.reduce((a: number, b) => a + b, 0),
      x2: p.hasX2,
      flip7: p.achievedFlip7,
      roundScore: score,
      totalScore: p.totalScore,
      busted: p.status === 'busted',
    };
  });

  const { winnerId, tiebreak } = evaluateVictory(state.players, state.targetScore);

  state.lastSummary = { round: state.roundNumber, entries, reason, tiebreak, winnerId };
  state.tiebreakNeeded = tiebreak;
  state.pendingAction = null;
  state.pendingGive = null;
  state.activeFlip3 = null;
  state.actionQueue = [];
  state.finalResume = null;
  state.turnPlayerId = null;

  if (winnerId) {
    state.winnerId = winnerId;
    state.phase = 'gameOver';
    log(state, `🏆 ${nameOf(state, winnerId)} wins the game with ${playerById(state, winnerId)!.totalScore} points!`);
  } else {
    state.phase = 'roundEnd';
    if (tiebreak) log(state, '⚖️ Tie at the top — tiebreaker round!');
    else log(state, `Round ${state.roundNumber} over: ${reason}`);
  }
}

export { calcRoundScore };
