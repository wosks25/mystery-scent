import {
  INTERACT_RADIUS,
  ITEMS,
  LANDMARKS,
  REPORTER_SURVEILLANCE_COOLDOWN_MS,
  SURVEILLANCE_COOLDOWN_MS,
  WET_DRY_MS,
  isItemId,
  type ItemId,
} from "@mystery/shared";
import type { ItemSlotState, PlayerState } from "../schema/GameState";
import { breakerLabel, clearIce } from "./IceFuseSystem";
import { consume } from "./InvestigationSystem";
import { result, sfxOut, type ActionResult, type RoomContext } from "./RoomContext";

export const FUSE_COOLDOWN_MS = 90000;
export const SURVEILLANCE_MS = 5000;
export const FLASHLIGHT_MS = 10000;

type MarkKind = "laundry" | "fuse" | "deduction" | "breaker" | "sink";

function near(player: PlayerState, kind: MarkKind): boolean {
  // 같은 종류 시설이 여러 곳일 수 있다 (세면대: 관리실·화장실)
  return LANDMARKS.some((mark) => mark.kind === kind && mark.floor === player.floor
    && Math.hypot(mark.x - player.x, mark.y - player.y) <= INTERACT_RADIUS);
}

export function nearLandmark(player: PlayerState, kind: MarkKind): boolean {
  return near(player, kind);
}

/** 3층 세탁기: 혈흔 무제한 세척 + 옷 젖음. 루미놀 이력(hadBloodEver)은 유지된다. 흙은 관리실 세면대에서. */
export function useWasher(ctx: RoomContext, player: PlayerState, now: number): ActionResult {
  if (!player.isAlive) return result("유령은 세탁기를 쓸 수 없습니다.");
  if (ctx.state.phase !== "PLAYING" && ctx.state.phase !== "DEDUCTION") return result("게임 중에만 쓸 수 있습니다.");
  if (!near(player, "laundry")) return result("세탁기에 더 가까이 가야 합니다.");
  let history = "";
  if (player.profileReady && player.job === "HOUSEWIFE") {
    const last = ctx.laundryLog[ctx.laundryLog.length - 1];
    history = last
      ? ` [주부] 세탁기 사용 기록 ${ctx.laundryLog.length}회, 마지막 사용 약 ${Math.round((now - last) / 1000)}초 전.`
      : " [주부] 아무도 세탁기를 쓰지 않았습니다.";
  }
  const dirty = player.hasBlood;
  player.hasBlood = false;
  player.isWet = true;
  ctx.wetLeft.set(player.sessionId, WET_DRY_MS);
  ctx.laundryLog.push(now);
  const text = dirty ? "옷을 세탁해 혈흔을 지웠습니다." : "세탁기를 돌렸습니다. 지울 혈흔은 없었습니다.";
  return result(`${text} 옷이 젖었습니다. (야외에서 더 빨리 마릅니다)${history}`, [sfxOut(player.sessionId, "WATER")]);
}

/** 1층 관리실 세면대: 흙 세척. 옷은 젖지 않는다. */
export function useSink(ctx: RoomContext, player: PlayerState): ActionResult {
  if (!player.isAlive) return result("유령은 쓸 수 없습니다.");
  if (ctx.state.phase !== "PLAYING" && ctx.state.phase !== "DEDUCTION") return result("게임 중에만 쓸 수 있습니다.");
  if (!near(player, "sink")) return result("세면대에 더 가까이 가야 합니다.");
  const had = player.hasMud;
  player.hasMud = false;
  return result(had ? "신발과 옷의 흙을 씻어냈습니다." : "씻을 흙이 없습니다.", had ? [sfxOut(player.sessionId, "WATER")] : []);
}

/**
 * 배전반 퓨즈: 내리는 것은 살인마만 (모든 층 암전). 정전 중에는 누구나 여기서 퓨즈를 올려 복구할 수 있다.
 * 누군가 차단기나 퓨즈를 올릴 때까지 정전이 유지된다.
 */
export function useFuse(ctx: RoomContext, player: PlayerState, now: number): ActionResult {
  if (ctx.killers.get(player.sessionId) !== true) {
    if (ctx.state.blackout && near(player, "fuse")) return useBreaker(ctx, player);
    return clearIce(ctx, player) ?? result("퓨즈를 내리는 것은 살인마만 할 수 있습니다. 정전되면 여기서 다시 올릴 수 있습니다.");
  }
  if (!player.isAlive || ctx.state.phase !== "PLAYING") return result("지금은 쓸 수 없습니다.");
  if (!near(player, "fuse")) return result("배전반에 더 가까이 가야 합니다.");
  if (ctx.state.blackout) return useBreaker(ctx, player);
  if (now < ctx.fuseReadyAt.value) return result(`퓨즈를 다시 내리려면 ${Math.ceil((ctx.fuseReadyAt.value - now) / 1000)}초 기다려야 합니다.`);
  ctx.state.blackout = true;
  ctx.state.iceMeltsAt = 0;
  ctx.fuseReadyAt.value = now + FUSE_COOLDOWN_MS;
  ctx.announcements.push(`전기가 나갔습니다! ${breakerLabel(ctx)}나 배전반 퓨즈를 올리면 복구됩니다.`);
  return result("퓨즈를 내렸습니다. 누군가 차단기나 퓨즈를 올릴 때까지 정전됩니다.");
}

/** 차단기: 누구나 정전을 복구할 수 있다. 배전반 퓨즈 앞에서도 누구나 복구할 수 있다. */
export function useBreaker(ctx: RoomContext, player: PlayerState): ActionResult {
  if (!player.isAlive) return result("유령은 차단기를 올릴 수 없습니다.");
  if (ctx.state.phase !== "PLAYING" && ctx.state.phase !== "DEDUCTION") return result("게임 중에만 쓸 수 있습니다.");
  if (!near(player, "breaker") && !near(player, "fuse")) {
    return result("차단기에 더 가까이 가야 합니다.");
  }
  if (!ctx.state.blackout) return result("전기가 정상입니다.");
  ctx.state.blackout = false;
  ctx.announcements.push(near(player, "fuse") ? "누군가 배전반 퓨즈를 올려 전기가 복구되었습니다." : "누군가 차단기를 올려 전기가 복구되었습니다.");
  return result(near(player, "fuse") ? "배전반 퓨즈를 올렸습니다. 전기가 돌아왔습니다." : "차단기를 올렸습니다.");
}

export function useSurveillance(ctx: RoomContext, player: PlayerState, slot: ItemSlotState, now: number): ActionResult {
  const readyAt = ctx.surveillanceReadyAt.get(player.sessionId) ?? 0;
  if (now < readyAt) return result(`플레이어 감시 재사용까지 ${Math.ceil((readyAt - now) / 1000)}초 남았습니다.`);
  const reporter = player.profileReady && player.job === "REPORTER";
  ctx.surveillanceReadyAt.set(player.sessionId, now + (reporter ? REPORTER_SURVEILLANCE_COOLDOWN_MS : SURVEILLANCE_COOLDOWN_MS));
  consume(player, slot);
  const pings = [...ctx.state.players.values()]
    .filter((p) => p.isAlive && p.sessionId !== player.sessionId)
    .map((p) => ({ floor: p.floor, x: Math.round(p.x), y: Math.round(p.y) }));
  return result("5초간 생존자 위치를 감시합니다.", [
    { to: player.sessionId, type: "surveillance", payload: { until: now + SURVEILLANCE_MS, pings } },
  ]);
}

export function useFlashlight(ctx: RoomContext, player: PlayerState, slot: ItemSlotState, now: number): ActionResult {
  if (!ctx.state.blackout) return result("정전 중이 아닐 때는 손전등이 필요 없습니다.");
  consume(player, slot);
  ctx.flashlightUntil.set(player.sessionId, now + FLASHLIGHT_MS);
  return result("손전등을 켰습니다. 10초간 시야가 돌아옵니다.", [
    { to: player.sessionId, type: "flashlight", payload: { until: now + FLASHLIGHT_MS } },
  ]);
}

/** 쓰레기봉투: 다른 아이템 1개(피묻은 비옷 포함)를 영구 삭제 */
export function useTrashBag(player: PlayerState, slot: ItemSlotState, targetSlotUid: unknown): ActionResult {
  if (typeof targetSlotUid !== "string" || targetSlotUid === slot.uid) return result("버릴 아이템을 선택하세요.");
  const index = player.inventory.findIndex((item) => item.uid === targetSlotUid);
  if (index < 0) return result("가방에 그 아이템이 없습니다.");
  const [removed] = player.inventory.splice(index, 1);
  consume(player, slot);
  const name = removed && isItemId(removed.itemId) ? ITEMS[removed.itemId as ItemId].name : "아이템";
  return result(`${name}을(를) 쓰레기봉투에 담아 영구히 없앴습니다.`);
}
