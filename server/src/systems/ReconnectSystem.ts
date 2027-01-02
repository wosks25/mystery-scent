import { myBombView } from "./BombSystem";
import { myCamerasOut } from "./CameraSystem";
import type { Outbound, RoomContext } from "./RoomContext";

/** 연결이 끊긴 뒤 자리를 지켜 주는 시간(초). 이 안에 돌아오면 그대로 이어서 한다. */
export const RECONNECT_GRACE_SEC = 30;
/** 방장이 내보낼 때 쓰는 종료 코드 (유예 없음) */
export const KICK_CODE = 4001;
/** Colyseus CloseCode.WITH_ERROR: 초당 메시지 한도를 크게 넘겨 서버가 끊은 경우 (유예 없음) */
const ERROR_CODE = 4002;

export function deservesGrace(code: number | undefined): boolean {
  return code !== KICK_CODE && code !== ERROR_CODE;
}

/** 끊긴 동안 놓치면 안 되는 개인 메시지 */
const KEEP = new Set(["clue", "friskResult", "coopRequest"]);
const MAX_KEPT = 30;

/** 끊긴 사람의 임시 우편함: 소켓 대신 두면 중요한 메시지만 모아 둔다. */
export class Mailbox {
  private readonly kept: Array<{ type: string; payload: unknown }> = [];

  send(type: string, payload?: unknown): void {
    if (!KEEP.has(type)) return;
    this.kept.push({ type, payload });
    if (this.kept.length > MAX_KEPT) this.kept.shift();
  }

  flush(to: { send: (type: string, payload?: unknown) => void }): void {
    for (const item of this.kept.splice(0)) to.send(item.type, item.payload);
  }
}

/** 돌아온 사람에게 다시 알려 줄 개인 정보 (공유 상태에 없는 것: 역할·쿨타임·은신·내 폭탄·내 카메라) */
export function privateSnapshot(ctx: RoomContext, id: string, now: number): Outbound[] {
  const out: Outbound[] = [];
  const add = (type: string, payload: unknown) => out.push({ to: id, type, payload });
  if (ctx.state.phase === "LOBBY") return out;
  const isKiller = ctx.killers.get(id);
  if (isKiller !== undefined) add("identity", { isKiller });
  add("killCooldown", { until: ctx.killCooldown.get(id) ?? 0 });
  add("stealth", { offerUntil: ctx.stealthOffers.get(id) ?? 0, stealthUntil: ctx.stealthUntil.get(id) ?? 0 });
  add("flashlight", { until: ctx.flashlightUntil.get(id) ?? 0 });
  add("myBomb", myBombView(ctx.bombs, id));
  out.push(myCamerasOut(ctx, id));
  // 끊기면 카메라 보기는 끝난다 (GameRoom.onDrop)
  add("cameraView", { camera: null });
  const frozen = (ctx.frozenUntil.get(id) ?? 0) - now;
  if (frozen > 0) add("frozen", { ms: frozen });
  return out;
}
