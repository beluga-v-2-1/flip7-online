import { useMemo, useState } from 'react';
import { sendAction, type RoomState } from '../lib/socket';
import { calcRoundScore } from '@shared/scoring';
import type { GameState, PlayerState } from '@shared/types';
import Scoreboard from '../components/Scoreboard';
import PlayerBoard from '../components/PlayerBoard';
import Controls from '../components/Controls';
import Feed from '../components/Feed';
import RulesModal from '../components/RulesModal';
import RoundSummaryModal from '../components/RoundSummaryModal';
import TargetModal from '../components/TargetModal';
import GiveModal from '../components/GiveModal';
import GameOverModal from '../components/GameOverModal';

interface Props {
  room: RoomState;
  myId: string;
  myName: string;
  onLeave: () => void;
}

export default function Game({ room, myId, myName, onLeave }: Props) {
  const state = room.state as GameState;
  const [showRules, setShowRules] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const me = state.players.find((p) => p.id === myId);
  const myTurn = state.phase === 'playing' && state.turnPlayerId === myId;
  const dealer = state.players[state.dealerIndex];
  const targetScore = state.targetScore;

  const ranked = useMemo(
    () => [...state.players].sort((a, b) => b.totalScore - a.totalScore),
    [state.players],
  );

  const act = async (payload: Parameters<typeof sendAction>[0]) => {
    const res = await sendAction(payload);
    if (!res.ok) setActionError(res.error ?? 'Action failed.');
    else setActionError(null);
  };

  const waitingFor = () => {
    if (state.phase === 'pendingAction' && state.pendingAction) {
      return state.pendingAction.casterId === myId
        ? null
        : `Waiting for ${state.pendingAction.casterName} to pick a ${state.pendingAction.card.action === 'freeze' ? 'Freeze' : 'Flip Three'} target…`;
    }
    if (state.phase === 'pendingGive' && state.pendingGive) {
      return state.pendingGive.playerId === myId
        ? null
        : `Waiting for ${state.pendingGive.playerName} to give away a Second Chance…`;
    }
    if (state.phase === 'playing' && state.turnPlayerId) {
      const t = state.players.find((p) => p.id === state.turnPlayerId);
      return t && t.id !== myId ? `${t.name}'s turn…` : null;
    }
    if (state.phase === 'roundEnd') return 'Round over — open the summary to continue.';
    return null;
  };

  return (
    <div className="min-h-dvh flex flex-col max-w-3xl mx-auto">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-slate-950/90 backdrop-blur border-b border-slate-800 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="font-black text-lg leading-none">
            <span className="bg-gradient-to-r from-amber-300 to-rose-500 bg-clip-text text-transparent">FLIP 7</span>
          </div>
          <span className="text-xs text-slate-500">
            R{state.roundNumber} · Dealer: {dealer?.name}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-slate-500 hidden sm:inline">
              🂠 {room.drawPileCount} · ✹ {room.discardPileCount}
            </span>
            <button
              onClick={() => setShowRules(true)}
              className="text-xs font-semibold rounded-full bg-slate-800 hover:bg-slate-700 px-3 py-1.5"
            >
              Rules
            </button>
            <button
              onClick={() => {
                if (confirm('Leave the game? You can rejoin with your nickname.')) onLeave();
              }}
              className="text-xs text-slate-400 hover:text-slate-200 px-1"
            >
              Leave
            </button>
          </div>
        </div>
      </header>

      {/* Live scoreboard */}
      <Scoreboard
        ranked={ranked}
        targetScore={targetScore}
        dealerId={dealer?.id}
        turnPlayerId={state.turnPlayerId}
        myId={myId}
      />

      {/* Players' hands */}
      <main className="flex-1 px-3 pb-40 pt-3">
        <PlayerBoard
          state={state}
          myId={myId}
          onSelectTarget={
            state.phase === 'pendingAction' && state.pendingAction?.casterId === myId
              ? (targetId) => act({ type: 'chooseTarget', targetId })
              : undefined
          }
        />
        {waitingFor() && (
          <div className="mt-3 text-center text-sm text-slate-400">{waitingFor()}</div>
        )}
        {actionError && (
          <div className="mt-2 text-center text-sm text-rose-400">{actionError}</div>
        )}
        {me && (
          <div className="mt-4 rounded-xl bg-slate-900/60 border border-slate-800 p-3 text-sm">
            <span className="text-slate-400">Your live round score: </span>
            <span className="font-bold text-amber-300">{calcRoundScore(me)}</span>
            {me.cards.length > 0 && (
              <span className="text-slate-500"> · {me.cards.length}/7 unique numbers</span>
            )}
          </div>
        )}
      </main>

      {/* Feed */}
      <div className="px-3 pb-28 md:pb-3">
        <Feed log={state.log} />
      </div>

      {/* Mobile controls pinned to the bottom */}
      <Controls
        myTurn={myTurn}
        roundLive={state.phase === 'playing'}
        onHit={() => act({ type: 'hit' })}
        onStay={() => act({ type: 'stay' })}
        liveScore={me ? calcRoundScore(me) : 0}
      />

      {/* Modals */}
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}

      {state.phase === 'pendingAction' && state.pendingAction?.casterId === myId && (
        <TargetModal
          state={state}
          onChoose={(targetId) => act({ type: 'chooseTarget', targetId })}
        />
      )}

      {state.phase === 'pendingGive' && state.pendingGive?.playerId === myId && (
        <GiveModal
          state={state}
          onChoose={(recipientId) => act({ type: 'chooseGive', recipientId })}
        />
      )}

      {state.phase === 'roundEnd' && state.lastSummary && (
        <RoundSummaryModal
          summary={state.lastSummary}
          targetScore={targetScore}
          onNext={() => act({ type: 'nextRound' })}
        />
      )}

      {state.phase === 'gameOver' && state.lastSummary && (
        <GameOverModal
          summary={state.lastSummary}
          winner={state.players.find((p) => p.id === state.winnerId) ?? null}
          onLeave={onLeave}
        />
      )}
    </div>
  );
}
