export type NumberValue = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type PlusValue = 2 | 4 | 6 | 8 | 10;
export type ActionKind = 'freeze' | 'flip3' | 'secondChance';

export type Card =
  | { kind: 'number'; value: NumberValue }
  | { kind: 'plus'; value: PlusValue }
  | { kind: 'x2' }
  | { kind: 'action'; action: ActionKind };

export type PlayerStatus = 'active' | 'stayed' | 'frozen' | 'busted' | 'flip7';

export interface PlayerState {
  id: string;
  name: string;
  color: string;
  totalScore: number;
  /** Unique face-up number cards this round. */
  cards: number[];
  /** +2/+4/+6/+8/+10 modifiers held this round. */
  plusModifiers: PlusValue[];
  hasX2: boolean;
  hasSecondChance: boolean;
  status: PlayerStatus;
  /** True when this player triggered Flip 7 this round. */
  achievedFlip7: boolean;
  /** Score awarded for the round (computed at round end). */
  roundScore: number;
}

export interface LogEntry {
  round: number;
  text: string;
}

export interface RoundSummaryEntry {
  playerId: string;
  name: string;
  numbers: number[];
  numberSum: number;
  plusSum: number;
  x2: boolean;
  flip7: boolean;
  roundScore: number;
  totalScore: number;
  busted: boolean;
}

export interface RoundSummary {
  round: number;
  entries: RoundSummaryEntry[];
  reason: string;
  tiebreak: boolean;
  winnerId: string | null;
}

/** A queued drawn action card waiting for target selection. */
export interface QueuedAction {
  casterId: string;
  card: Card & { kind: 'action' };
}

export interface PendingAction {
  casterId: string;
  casterName: string;
  card: Extract<Card, { kind: 'action' }>;
  /** Valid target player ids. */
  eligibleTargets: string[];
}

export interface PendingGive {
  playerId: string;
  playerName: string;
  /** Players who may receive the extra Second Chance (active, none held). */
  eligibleRecipients: string[];
  /** True when no one is eligible (card is discarded). */
  discardOnly: boolean;
}

export interface ActiveFlip3 {
  targetId: string;
  remaining: number;
  drawnSoFar: Card[];
  queue: Card[];
}

export type GamePhase =
  | 'lobby'
  | 'dealing'
  | 'playing'
  | 'pendingAction'
  | 'pendingGive'
  | 'flip3'
  | 'roundEnd'
  | 'gameOver';

export interface GameState {
  phase: GamePhase;
  players: PlayerState[];
  dealerIndex: number;
  roundNumber: number;
  targetScore: number;
  drawPile: Card[];
  discardPile: Card[];
  dealCursor: number;
  turnPlayerId: string | null;
  /** Unix ms when the current turn expires (server sets this, client reads it). */
  turnDeadline: number | null;
  pendingAction: PendingAction | null;
  pendingGive: PendingGive | null;
  activeFlip3: ActiveFlip3 | null;
  actionQueue: QueuedAction[];
  /** What to do once every pending resolution clears. */
  finalResume: { kind: 'turn'; playerId: string } | { kind: 'deal' } | null;
  lastSummary: RoundSummary | null;
  winnerId: string | null;
  tiebreakNeeded: boolean;
  log: LogEntry[];
}

export type Rng = () => number;
