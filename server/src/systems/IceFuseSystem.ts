import { LANDMARKS, MAPS, isMapId } from "@mystery/shared";
import type { ItemSlotState, PlayerState } from "../schema/GameState";
import { nearLandmark } from "./FacilitySystem";
import { consume } from "./InvestigationSystem";
import { result, type ActionResult, type RoomContext } from "./RoomContext";

/**
 * 얼음 퓨즈 (원작 사죄·향수): 살인마가 퓨즈 위에 얼음을 올려두면 40초 뒤 녹아 합선 → 정전.
 * 살인마는 그사이 다른 곳에서 알리바이를 만들 수 있다. 녹기 전에는 누구나 퓨즈 앞에서 E로 치울 수 있다.
 */
export const ICE_MELT_MS = 40_000;

/** 이번 판 맵의 차단기 이름 (안내 문구용) */
export function breakerLabel(ctx: RoomContext): string {
  const floors: readonly string[] = MAPS[isMapId(ctx.state.mapId) ? ctx.state.mapId : "MANSION"].floors;
  const mark = LANDMARKS.find((item) => item.kind === "breaker" && floors.includes(item.floor));
  return mark?.label ?? "차단기";
}

export function useIce(ctx: RoomContext, player: PlayerState, slot: ItemSlotState, now: number): ActionResult {
  if (ctx.killers.get(player.sessionId) !== true) return result("얼음은 살인마만 쓸 수 있습니다.");
  if (ctx.state.phase !== "PLAYING") return result("지금은 쓸 수 없습니다.");
  if (!nearLandmark(player, "fuse")) return result("퓨즈(배전반) 앞에서 써야 합니다.");
  if (ctx.state.blackout) return result("이미 정전된 상태입니다.");
  if (ctx.state.iceMeltsAt > 0) return result("퓨즈 위에 이미 얼음이 놓여 있습니다.");
  consume(player, slot);
  ctx.state.iceMeltsAt = now + ICE_MELT_MS;
  return result("퓨즈 위에 얼음을 올려두었습니다. 약 40초 뒤 녹아 정전됩니다. 그 전에 누가 치우면 실패합니다.");
}

/** 퓨즈 앞에서 E: 얼음이 있으면 치운다. 치웠으면 true. */
export function clearIce(ctx: RoomContext, player: PlayerState): ActionResult | null {
  if (ctx.state.iceMeltsAt <= 0 || !player.isAlive || !nearLandmark(player, "fuse")) return null;
  ctx.state.iceMeltsAt = 0;
  return result("퓨즈 위에 놓인 얼음을 치웠습니다. 누군가 정전을 노린 것 같습니다.");
}

/** 매 틱: 얼음이 다 녹으면 정전 */
export function stepIce(ctx: RoomContext, now: number): void {
  const at = ctx.state.iceMeltsAt;
  if (at <= 0 || now < at) return;
  ctx.state.iceMeltsAt = 0;
  if (ctx.state.phase !== "PLAYING" || ctx.state.blackout) return;
  ctx.state.blackout = true;
  ctx.announcements.push(`퓨즈가 젖어 합선되었습니다! 정전됐습니다. ${breakerLabel(ctx)}나 배전반 퓨즈를 올리면 복구됩니다.`);
}
