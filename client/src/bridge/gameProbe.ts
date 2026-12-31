import type { PlayerView, RoomView } from "@mystery/shared";
import { eventBus } from "./EventBus";

/**
 * 개발 전용 읽기 창구: window.__gameState()
 * 자동 플레이 시험(e2e/)이 캔버스 안의 상태를 읽는 데 쓴다. main.tsx 가 개발 모드에서만 켜므로 배포판에는 들어가지 않는다.
 * 이 브라우저가 서버에서 받은 것만 복사해 돌려준다. 게임을 바꾸는 기능은 넣지 않는다.
 */
export interface GameProbe {
  sessionId: string;
  /** 살인마 통보 전이면 null */
  isKiller: boolean | null;
  me: PlayerView | null;
  room: RoomView | null;
}

declare global {
  interface Window {
    __gameState?: () => GameProbe;
  }
}

export function startGameProbe(): void {
  let sessionId = "";
  let isKiller: boolean | null = null;
  let room: RoomView | null = null;
  eventBus.on("session", (data) => { sessionId = data.sessionId; });
  eventBus.on("identity", (data) => { isKiller = data.isKiller; });
  eventBus.on("state", (view) => {
    room = view;
    if (view.phase === "LOBBY") isKiller = null;
  });
  window.__gameState = () => structuredClone({
    sessionId,
    isKiller,
    me: room?.players.find((p) => p.sessionId === sessionId) ?? null,
    room,
  });
}
