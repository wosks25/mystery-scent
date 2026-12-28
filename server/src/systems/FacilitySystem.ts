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

/**
 * 씻기: 혈흔·흙·먼지를 한 번에 지운다. 지운 것들의 이름을 돌려준다.
 * 혈흔을 지우면 옷이 젖는다(씻은 티가 난다). 루미놀 이력(hadBloodEver)은 남는다.
 */
function washBody(ctx: RoomContext, player: PlayerState, wetAlways: boolean): string[] {
  const washed: string[] = [];
  if (player.hasBlood) washed.push("혈흔");
  if (player.hasMud) washed.push("흙");
  if (player.hasDust) washed.push("먼지");
  const hadBlood = player.hasBlood;
  player.hasBlood = false;
  player.hasMud = false;
  player.hasDust = false;
  if (wetAlways || hadBlood) {
    player.isWet = true;
    ctx.wetLeft.set(player.sessionId, WET_DRY_MS);
  }
  return washed;
}

/** "혈흔·흙·먼지" + 을/를 (마지막 글자 받침 기준) */
function objectList(words: string[]): string {
  const text = words.join("·");
  const last = text.charCodeAt(text.length - 1) - 0xac00;
  return `${text}${last >= 0 && last % 28 !== 0 ? "을" : "를"}`;
}

/** 세탁기: 혈흔·흙·먼지를 모두 지우고 옷이 젖는다. */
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
  const washed = washBody(ctx, player, true);
  ctx.laundryLog.push(now);
  const text = washed.length > 0 ? `옷을 세탁해 ${objectList(washed)} 지웠습니다.` : "세탁기를 돌렸습니다. 지울 얼룩은 없었습니다.";
  return result(`${text} 옷이 젖었습니다. (야외에서 더 빨리 마릅니다)${history}`, [sfxOut(player.sessionId, "WATER")]);
}

/** 세면대: 혈흔·흙·먼지를 모두 씻는다. 흙·먼지만 씻으면 옷이 젖지 않지만, 혈흔을 씻으면 젖는다. */
export function useSink(ctx: RoomContext, player: PlayerState): ActionResult {
  if (!player.isAlive) return result("유령은 쓸 수 없습니다.");
  if (ctx.state.phase !== "PLAYING" && ctx.state.phase !== "DEDUCTION") return result("게임 중에만 쓸 수 있습니다.");
  if (!near(player, "sink")) return result("세면대에 더 가까이 가야 합니다.");
  const hadBlood = player.hasBlood;
  const washed = washBody(ctx, player, false);
  if (washed.length === 0) return result("씻을 것이 없습니다. (혈흔·흙·먼지 모두 없음)");
  const tail = hadBlood ? " 옷이 젖었습니다. (야외에서 더 빨리 마릅니다)" : " 옷은 젖지 않았습니다.";
  return result(`${objectList(washed)} 씻어냈습니다.${tail}`, [sfxOut(player.sessionId, "WATER")]);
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
