import { useMemo, useState, useEffect, useRef } from 'react';
import { sendAction, type RoomState } from '../lib/socket';
import { calcRoundScore } from '@shared/scoring';
import type { GameState } from '@shared/types';
import PlayerBoard from '../components/PlayerBoard';
import Controls from '../components/Controls';
import Feed from '../components/Feed';
import Scoreboard from '../components/Scoreboard';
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

export default function Game({ room, myId, myName: _myName, onLeave }: Props) {
  const state = room.state as GameState;
  const [showRules, setShowRules] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  // Flash the screen blue when it becomes our turn
  const [turnFlash, setTurnFlash] = useState(false);
  const prevTurnId = useRef<string | null>(null);

  const me = state.players.find((p) => p.id === myId);
  const myTurn = state.phase === 'playing' && state.turnPlayerId === myId;
  const dealer = state.players[state.dealerIndex];
  const targetScore = state.targetScore;

  useEffect(() => {
    if (state.turnPlayerId === myId && prevTurnId.current !== myId) {
      setTurnFlash(true);
      const t = setTimeout(() => setTurnFlash(false), 600);
      return () => clearTimeout(t);
    }
    prevTurnId.current = state.turnPlayerId;
  }, [state.turnPlayerId, myId]);

  const ranked = useMemo(
    () => [...state.players].sort((a, b) => b.totalScore - a.totalScore),
    [state.players],
  );

  const act = async (payload: Parameters<typeof sendAction>[0]) => {
    const res = await sendAction(payload);
    if (!res.ok) setActionError(res.error ?? 'Action failed.');
    else setActionError(null);
  };

  const waitingMsg = () => {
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
      if (t && t.id !== myId) return `${t.name}'s turn…`;
    }
    return null;
  };

  return (
    <div
      className={`min-h-dvh flex flex-col max-w-3xl mx-auto transition-colors duration-300
        ${turnFlash ? 'bg-blue-950' : 'bg-slate-950'}`}
    >
      {/* Header */}
      <header className="sticky top-0 z-20 bg-slate-950/95 backdrop-blur border-b border-slate-800 px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="font-black text-lg bg-gradient-to-r from-amber-300 to-rose-500 bg-clip-text text-transparent">
            FLIP 7
          </span>
          <span className="text-xs text-slate-500">
            Round {state.roundNumber} · Dealer: {dealer?.name}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-slate-600 hidden sm:inline">
              🂠 {room.drawPileCount}
            </span>
            <button
              onClick={() => setShowRules(true)}
              className="text-xs font-semibold rounded-full bg-slate-800 hover:bg-slate-700 px-3 py-1.5"
            >
              Rules
            </button>
            <button
              onClick={() => { if (confirm('Leave the game?')) onLeave(); }}
              className="text-xs text-slate-500 hover:text-slate-200 px-1"
            >
              Leave
            </button>
          </div>
        </div>
      </header>

      {/* MY TURN banner */}
      {myTurn && (
        <div className="bg-amber-500 text-slate-950 text-center font-black text-sm py-1.5 tracking-wide animate-pulse">
          ★ YOUR TURN — HIT or STAY ★
        </div>
      )}

      {/* Players area (scrollable) */}
      <main className="flex-1 overflow-y-auto px-3 pt-3 pb-2">
        <PlayerBoard
          key={state.roundNumber}
          state={state}
          myId={myId}
          onSelectTarget={
            state.phase === 'pendingAction' && state.pendingAction?.casterId === myId
              ? (targetId) => act({ type: 'chooseTarget', targetId })
              : undefined
          }
        />

        {waitingMsg() && (
          <div className="mt-3 text-center text-sm text-slate-400 italic">{waitingMsg()}</div>
        )}
        {actionError && (
          <div className="mt-2 text-center text-sm text-rose-400 font-semibold">{actionError}</div>
        )}
        {me && (
          <div className="mt-3 rounded-xl bg-slate-900/60 border border-slate-800 px-3 py-2 text-sm flex items-center justify-between">
            <span className="text-slate-400">Your round score</span>
            <span className="font-black text-amber-300 tabular-nums text-lg">{calcRoundScore(me)}</span>
          </div>
        )}

        <div className="mt-3">
          <Feed log={state.log} />
        </div>
      </main>

      {/* Scoreboard pinned above controls */}
      <div className="px-3 pb-[88px]">
        <Scoreboard
          ranked={ranked}
          targetScore={targetScore}
          dealerId={dealer?.id}
          turnPlayerId={state.turnPlayerId}
          myId={myId}
        />
      </div>

      {/* Controls pinned to bottom */}
      <Controls
        myTurn={myTurn}
        roundLive={state.phase === 'playing'}
        onHit={() => act({ type: 'hit' })}
        onStay={() => act({ type: 'stay' })}
        liveScore={me ? calcRoundScore(me) : 0}
        turnDeadline={state.turnDeadline ?? null}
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
