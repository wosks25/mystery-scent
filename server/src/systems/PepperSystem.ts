import { hasLineOfSight, PEPPER_KILLER_MS, PEPPER_MS, PEPPER_RANGE, type FloorId } from "@mystery/shared";
import type { PlayerState } from "../schema/GameState";
import { sightBlockers } from "./DoorSystem";
import { consume } from "./InvestigationSystem";
import { isStealthed } from "./KillerSkillSystem";
import { warpPlayer } from "./PositionSystem";
import { displayName, result, type ActionResult, type RoomContext } from "./RoomContext";

/**
 * 후추스프레이: 고른 플레이어, 고르지 않았으면 시야 안 가장 가까운 플레이어를 잠시 멈춰 세운다.
 * 시민이 뿌리면 2.5초, 살인마가 뿌리면 0.5초. 사거리 PEPPER_RANGE, 벽 너머·은신한 사람에게는 안 된다.
 */
function canSpray(ctx: RoomContext, actor: PlayerState, target: PlayerState | undefined, now: number): target is PlayerState {
  if (!target || target.sessionId === actor.sessionId || !target.isAlive || target.floor !== actor.floor) return false;
  if (isStealthed(ctx, target.sessionId, now)) return false;
  if (Math.hypot(target.x - actor.x, target.y - actor.y) > PEPPER_RANGE) return false;
  return hasLineOfSight(actor.floor as FloorId, actor.x, actor.y, target.x, target.y, sightBlockers(ctx.state, actor.floor));
}

export function usePepper(
  ctx: RoomContext,
  actor: PlayerState,
  slot: PlayerState["inventory"][number],
  targetId: unknown,
  now: number,
): ActionResult {
  const picked = typeof targetId === "string" && targetId ? ctx.state.players.get(targetId) : undefined;
  if (picked && !canSpray(ctx, actor, picked, now)) {
    return result(`후추스프레이: ${displayName(picked)}은(는) ${PEPPER_RANGE}px 안에 보이지 않아 뿌릴 수 없습니다.`);
  }
  let target = picked;
  if (!target) {
    let best = PEPPER_RANGE + 1;
    for (const p of ctx.state.players.values()) {
      if (!canSpray(ctx, actor, p, now)) continue;
      const d = Math.hypot(p.x - actor.x, p.y - actor.y);
      if (d < best) {
        best = d;
        target = p;
      }
    }
  }
  if (!target) return result(`후추스프레이: ${PEPPER_RANGE}px 안에 보이는 사람이 없습니다.`);
  consume(actor, slot);
  const ms = ctx.killers.get(actor.sessionId) === true ? PEPPER_KILLER_MS : PEPPER_MS;
  const until = Math.max(ctx.frozenUntil.get(target.sessionId) ?? 0, now + ms);
  ctx.frozenUntil.set(target.sessionId, until);
  target.stunned = true;
  // 날아오던 예전 위치를 무시하도록 제자리 warp (클라이언트 예측도 여기로 맞춰진다)
  warpPlayer(target, target.floor, target.x, target.y);
  const sec = (ms / 1000).toFixed(1).replace(/\.0$/, "");
  return result(`${displayName(target)}에게 후추스프레이를 뿌렸습니다. ${sec}초 동안 움직이지 못합니다.`, [
    { to: target.sessionId, type: "frozen", payload: { ms } },
    { to: target.sessionId, type: "notice", payload: { text: `후추스프레이를 맞았습니다! ${sec}초 동안 움직일 수 없습니다.` } },
  ]);
}

/** 매 틱: 멈춤이 끝난 사람 풀어 주기 */
export function stepPepper(ctx: RoomContext, now: number): void {
  for (const [id, until] of ctx.frozenUntil) {
    if (until > now) continue;
    ctx.frozenUntil.delete(id);
    const p = ctx.state.players.get(id);
    if (p) p.stunned = false;
  }
}

export function isFrozen(ctx: RoomContext, id: string, now: number): boolean {
  return (ctx.frozenUntil.get(id) ?? 0) > now;
}
