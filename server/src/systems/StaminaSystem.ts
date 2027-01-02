import { RUN_SPEED_MULT, STAMINA_DRAIN_PER_SEC, STAMINA_MAX, STAMINA_REGEN_PER_SEC, WET_DRY_MS } from "@mystery/shared";
import type { Outbound, RoomContext } from "./RoomContext";

/**
 * 달리기와 스태미너 (원작 사죄의 체력·땀을 단순화).
 * - Shift(휴대폰 [달리기])를 누르고 움직이는 동안 이동 +15%, 스태미너가 줄어든다.
 * - 0 이 되면 가득 찰 때까지 못 달리고 땀에 옷이 젖는다(몸상태·발자국에 드러남).
 * - 안 달릴 때 천천히 회복한다.
 */
export interface StaminaState {
  /** 달리기 키를 누르고 있는 사람 */
  wanted: Set<string>;
  /** 마지막으로 실제로 움직인 시각 (가만히 서서 Shift 만 누르면 줄지 않게) */
  movedAt: Map<string, number>;
  /** 소수점까지 든 실제 값 (상태에는 정수만 보낸다) */
  value: Map<string, number>;
  /** 지금 달리는 중인 사람 (이동 검증 배율용) */
  running: Set<string>;
}

export function newStaminaState(): StaminaState {
  return { wanted: new Set(), movedAt: new Map(), value: new Map(), running: new Set() };
}

export function setRunWanted(st: StaminaState, id: string, on: unknown): void {
  if (on === true) st.wanted.add(id);
  else st.wanted.delete(id);
}

/** 이동 검증에 곱할 달리기 배율 */
export function runBoost(st: StaminaState, id: string, exhausted: boolean): number {
  if (st.running.has(id)) return RUN_SPEED_MULT;
  return st.wanted.has(id) && !exhausted && (st.value.get(id) ?? STAMINA_MAX) > 0 ? RUN_SPEED_MULT : 1;
}

export function markMoved(st: StaminaState, id: string, now: number): void {
  st.movedAt.set(id, now);
}

export function stepStamina(ctx: RoomContext, st: StaminaState, dtSec: number, now: number, sprintingNow: (id: string) => boolean): Outbound[] {
  const out: Outbound[] = [];
  const playing = ctx.state.phase === "PLAYING" || ctx.state.phase === "DEDUCTION";
  for (const p of ctx.state.players.values()) {
    const id = p.sessionId;
    let v = st.value.get(id) ?? STAMINA_MAX;
    const moving = now - (st.movedAt.get(id) ?? 0) < 250;
    const running = playing && p.isAlive && st.wanted.has(id) && !p.exhausted && v > 0 && moving;
    if (running) {
      st.running.add(id);
      v = Math.max(0, v - STAMINA_DRAIN_PER_SEC * dtSec);
      if (v <= 0) {
        st.running.delete(id);
        p.exhausted = true;
        p.isWet = true;
        ctx.wetLeft.set(id, WET_DRY_MS);
        out.push({ to: id, type: "notice", payload: { text: "숨이 차서 더 달릴 수 없습니다. 땀에 옷이 젖었습니다. (스태미너가 다 찰 때까지 못 달림)" } });
      }
    } else {
      st.running.delete(id);
      v = Math.min(STAMINA_MAX, v + STAMINA_REGEN_PER_SEC * dtSec);
      if (p.exhausted && v >= STAMINA_MAX) p.exhausted = false;
    }
    st.value.set(id, v);
    const shown = Math.floor(v);
    if (p.stamina !== shown) p.stamina = shown;
    // 달리거나 학생 Q 질주 중이면 발소리가 크게 들린다
    const loud = st.running.has(id) || sprintingNow(id);
    if (p.sprinting !== loud) p.sprinting = loud;
  }
  return out;
}

export function resetStamina(st: StaminaState): void {
  st.wanted.clear();
  st.movedAt.clear();
  st.value.clear();
  st.running.clear();
}

export function forgetStamina(st: StaminaState, id: string): void {
  st.wanted.delete(id);
  st.movedAt.delete(id);
  st.value.delete(id);
  st.running.delete(id);
}
