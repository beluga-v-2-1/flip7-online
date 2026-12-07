import { useEffect, useRef, useState } from 'react';
import { socket, joinRoom, type RoomState } from './lib/socket';
import { getNickname, getPlayerId, setNickname as saveNickname } from './lib/identity';
import NicknameScreen from './screens/NicknameScreen';
import Lobby from './screens/Lobby';
import Game from './screens/Game';

type View = 'nickname' | 'connecting' | 'joined';

export default function App() {
  const playerId = useRef(getPlayerId()).current;
  const [nickname, setNickname] = useState(getNickname());
  const [view, setView] = useState<View>('nickname');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);

  useEffect(() => {
    socket.connect();
    const onState = (state: RoomState) => {
      setRoom(state);
      setView('joined');
    };
    const onConnect = () => {
      // auto-rejoin if we were in a room (mobile refresh / reconnect)
      const lastRoom = sessionStorage.getItem('flip7:room');
      const name = localStorage.getItem('flip7:nickname');
      if (lastRoom && name && !room) {
        joinRoom({ roomCode: lastRoom, playerId, name }).then((res) => {
          if (!res.ok) sessionStorage.removeItem('flip7:room');
        });
      }
    };
    const onDisconnect = () => {
      setJoinError('Connection lost — reconnecting…');
    };
    socket.on('state', onState);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    return () => {
      socket.off('state', onState);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleJoin = async (opts: { roomCode: string; name: string; isCreate?: boolean }) => {
    setJoinError(null);
    saveNickname(opts.name);
    setNickname(opts.name);
    setView('connecting');
    const res = await joinRoom({ ...opts, playerId });
    if (res.ok && res.roomCode) {
      sessionStorage.setItem('flip7:room', res.roomCode);
      const url = new URL(window.location.href);
      url.searchParams.set('room', res.roomCode);
      window.history.replaceState({}, '', url);
      setView('joined');
    } else {
      setJoinError(res.error ?? 'Could not join room.');
      setView('nickname');
    }
  };

  const leaveRoom = () => {
    socket.emit('room:leave');
    sessionStorage.removeItem('flip7:room');
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url);
    setRoom(null);
    setView('nickname');
  };

  if (view !== 'joined' || !room) {
    return (
      <NicknameScreen
        initialNickname={nickname}
        onJoin={handleJoin}
        error={joinError}
        busy={view === 'connecting'}
        presetRoom={new URLSearchParams(window.location.search).get('room')?.toUpperCase() ?? ''}
      />
    );
  }

  if (!room.state) {
    return (
      <Lobby
        room={room}
        myId={playerId}
        onLeave={leaveRoom}
      />
    );
  }

  return (
    <Game
      room={room}
      myId={playerId}
      myName={nickname || room.players.find((p) => p.id === playerId)?.name || 'You'}
      onLeave={leaveRoom}
    />
  );
}
