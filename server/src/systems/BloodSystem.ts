import { BLOOD_PUDDLE_RADIUS, type FloorId } from "@mystery/shared";
import type { CorpseState, PlayerState } from "../schema/GameState";

export const BLOOD_GRACE_MS = 1800;

export interface BloodCheckResult {
  convertedRaincoat: boolean;
  stained: boolean;
}

/**
 * 비옷을 입고 있으면 피 오염(hasBlood, hadBloodEver)을 모두 막고
 * 해당 인벤토리 슬롯을 착용 불가 bloody_raincoat 로 바꾼다.
 */
export function applyBloodExposure(
  player: PlayerState,
  hadBloodEver: Set<string>,
  graceUntil?: Map<string, number>,
  now?: number,
): BloodCheckResult {
  const coat = player.inventory.find((slot) => slot.itemId === "raincoat" && slot.equipped);
  if (coat) {
    coat.itemId = "bloody_raincoat";
    coat.equipped = false;
    coat.usesLeft = 1;
    if (graceUntil && now !== undefined) graceUntil.set(player.sessionId, now + BLOOD_GRACE_MS);
    return { convertedRaincoat: true, stained: false };
  }
  const fresh = !player.hasBlood;
  player.hasBlood = true;
  hadBloodEver.add(player.sessionId);
  return { convertedRaincoat: false, stained: fresh };
}

export function stepBloodPuddles(
  players: Iterable<PlayerState>,
  corpses: Iterable<CorpseState>,
  hadBloodEver: Set<string>,
  graceUntil: Map<string, number>,
  now: number,
): Array<{ sessionId: string; text: string }> {
  const puddles: Array<{ floor: FloorId; x: number; y: number }> = [];
  for (const corpse of corpses) {
    if (!corpse.hasBloodPuddle) continue;
    puddles.push({ floor: corpse.floor as FloorId, x: corpse.x, y: corpse.y });
  }
  if (puddles.length === 0) return [];

  const notices: Array<{ sessionId: string; text: string }> = [];
  for (const player of players) {
    if (!player.isAlive) continue;
    if ((graceUntil.get(player.sessionId) ?? 0) > now) continue;
    const stepped = puddles.some(
      (puddle) =>
        puddle.floor === player.floor &&
        Math.hypot(player.x - puddle.x, player.y - puddle.y) <= BLOOD_PUDDLE_RADIUS,
    );
    if (!stepped) continue;
    const result = applyBloodExposure(player, hadBloodEver, graceUntil, now);
    if (result.convertedRaincoat) {
      notices.push({
        sessionId: player.sessionId,
        text: "피웅덩이를 밟았으나 비옷이 혈흔을 막고 피묻은 비옷으로 바뀌었습니다.",
      });
    } else if (result.stained) {
      notices.push({
        sessionId: player.sessionId,
        text: "바닥 피웅덩이를 밟아 옷에 혈흔이 묻었습니다.",
      });
    }
  }
  return notices;
}
