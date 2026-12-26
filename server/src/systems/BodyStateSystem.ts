import { BRACELET_INTERVAL_MS, BRACELET_MS, OUTDOOR_DRY_FACTOR, ZONES, zoneLabel, type FloorId } from "@mystery/shared";
import type { ItemSlotState, PlayerState } from "../schema/GameState";
import { consume, reachPlayer } from "./InvestigationSystem";
import { clueOut, displayName, result, type ActionResult, type Outbound, type RoomContext } from "./RoomContext";

/** 옷 젖음 건조: 실내 기본 속도, 야외는 4배 빠르게 마른다. */
export function stepDrying(ctx: RoomContext, dtMs: number): void {
  for (const [id, left] of [...ctx.wetLeft.entries()]) {
    const player = ctx.state.players.get(id);
    if (!player) {
      ctx.wetLeft.delete(id);
      continue;
    }
    const next = left - dtMs * (ZONES[player.floor as FloorId]?.muddy ? OUTDOOR_DRY_FACTOR : 1);
    if (next > 0) {
      ctx.wetLeft.set(id, next);
      continue;
    }
    ctx.wetLeft.delete(id);
    player.isWet = false;
  }
}

/** 전자팔찌: 대상에게 채우면 2분간 10초마다 위치가 사용자의 수첩에 기록된다. */
export function useBracelet(ctx: RoomContext, player: PlayerState, slot: ItemSlotState, targetId: unknown, now: number): ActionResult {
  const target = reachPlayer(ctx, player, targetId);
  if (typeof target === "string") return result(target);
  consume(player, slot);
  ctx.bracelets.push({ ownerId: player.sessionId, targetId: target.sessionId, until: now + BRACELET_MS, nextAt: now });
  return result(`${displayName(target)}에게 전자팔찌를 채웠습니다. 2분간 위치가 수첩에 기록됩니다.`);
}

export function stepBracelets(ctx: RoomContext, now: number): Outbound[] {
  const out: Outbound[] = [];
  ctx.bracelets = ctx.bracelets.filter((b) => b.until > now && ctx.state.players.has(b.ownerId) && ctx.state.players.has(b.targetId));
  for (const b of ctx.bracelets) {
    if (now < b.nextAt) continue;
    b.nextAt = now + BRACELET_INTERVAL_MS;
    const target = ctx.state.players.get(b.targetId) as PlayerState;
    const where = target.isAlive ? zoneLabel(target.floor as FloorId, target.x, target.y) : "신호 끊김(사망)";
    out.push(clueOut(b.ownerId, `[전자팔찌] ${displayName(target)}: ${where}`, now, true));
  }
  return out;
}
