import type { Room } from "@colyseus/sdk";
import { eventBus } from "../bridge/EventBus";
import { observeClock, resetServerClock } from "../bridge/serverClock";

const PING_MS = 4000;
/** 답이 이만큼 연속으로 없으면 끊긴 것으로 보고 다시 연결한다 (와이파이↔LTE 전환은 끊김 신호가 늦게 온다) */
const MAX_UNANSWERED = 3;

/** 서버 시각 맞추기 + 끊김 감지·자동 재접속. 정리 함수 목록을 돌려준다. */
export function watchLink(room: Room): Array<() => void> {
  resetServerClock();
  // 서버가 자리를 지켜 주는 30초 동안 약 2초마다 다시 시도한다
  Object.assign(room.reconnection, { minUptime: 0, maxDelay: 2000, maxRetries: 17 });

  let unanswered = 0;
  const ping = () => {
    if (room.reconnection.isReconnecting) return;
    if (unanswered >= MAX_UNANSWERED) {
      unanswered = 0;
      void room.leave(false);
      return;
    }
    unanswered += 1;
    room.send("clock", { sentAt: Date.now() });
  };
  const onDrop = () => {
    unanswered = 0;
    eventBus.emit("net:reconnecting", true);
  };
  const onReconnect = () => {
    eventBus.emit("net:reconnecting", false);
    ping();
  };
  room.onDrop(onDrop);
  room.onReconnect(onReconnect);
  const offClock = room.onMessage("clock", (m: { sentAt: number; serverAt: number }) => {
    unanswered = 0;
    observeClock(Number(m?.sentAt), Number(m?.serverAt), Date.now());
  });
  ping();
  const timer = window.setInterval(ping, PING_MS);
  return [
    offClock,
    () => window.clearInterval(timer),
    () => room.onDrop.remove(onDrop),
    () => room.onReconnect.remove(onReconnect),
    () => eventBus.emit("net:reconnecting", false),
  ];
}
