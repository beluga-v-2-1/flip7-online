const NICK_KEY = 'flip7:nickname';
const ID_KEY = 'flip7:playerId';

export function getNickname(): string {
  return localStorage.getItem(NICK_KEY) ?? '';
}

export function setNickname(name: string): void {
  localStorage.setItem(NICK_KEY, name);
}

/** Stable per-browser player id so refreshes / reconnects rejoin the seat. */
export function getPlayerId(): string {
  let id = localStorage.getItem(ID_KEY);
  if (!id) {
    id = (crypto.randomUUID?.() ?? `p-${Math.random().toString(36).slice(2)}${Date.now()}`);
    localStorage.setItem(ID_KEY, id);
  }
  return id;
}
