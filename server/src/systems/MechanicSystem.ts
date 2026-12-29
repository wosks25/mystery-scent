import { MECHANIC_FUSE_COOLDOWN_MS } from "@mystery/shared";
import type { PlayerState } from "../schema/GameState";
import { breakerLabel } from "./IceFuseSystem";
import { result, type ActionResult, type RoomContext } from "./RoomContext";

/**
 * 정비공 능력 (Q): 어디서든 배전반 퓨즈를 원격으로 내리거나 올린다. 쿨타임 6분 (판이 끝나면 초기화).
 * 정전이면 복구하고, 전기가 들어와 있으면 정전시킨다. 공지는 누가 했는지 밝히지 않는다.
 */
export function remoteFuse(ctx: RoomContext, player: PlayerState, readyAt: Map<string, number>, now: number): ActionResult {
  if (!player.isAlive || ctx.state.phase !== "PLAYING") return result("지금은 쓸 수 없습니다.");
  if (!player.profileReady || player.job !== "MECHANIC") return result("원격 퓨즈 조작은 정비공만 할 수 있습니다.");
  const until = readyAt.get(player.sessionId) ?? 0;
  if (now < until) {
    const left = Math.ceil((until - now) / 1000);
    return result(`원격 퓨즈는 ${Math.floor(left / 60)}분 ${left % 60}초 뒤에 다시 쓸 수 있습니다.`);
  }
  const next = now + MECHANIC_FUSE_COOLDOWN_MS;
  readyAt.set(player.sessionId, next);
  const cooldown = { to: player.sessionId, type: "mechanicCooldown", payload: { until: next } };
  if (ctx.state.blackout) {
    ctx.state.blackout = false;
    ctx.announcements.push("누군가 퓨즈를 올려 전기가 복구되었습니다.");
    return result("원격으로 퓨즈를 올렸습니다. 전기가 돌아왔습니다. (다음 사용까지 6분)", [cooldown]);
  }
  ctx.state.blackout = true;
  ctx.state.iceMeltsAt = 0;
  ctx.announcements.push(`전기가 나갔습니다! ${breakerLabel(ctx)}나 배전반 퓨즈를 올리면 복구됩니다.`);
  return result("원격으로 퓨즈를 내렸습니다. 누군가 올릴 때까지 정전됩니다. (다음 사용까지 6분)", [cooldown]);
}
