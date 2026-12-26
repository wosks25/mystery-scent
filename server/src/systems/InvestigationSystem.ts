import {
  INVESTIGATE_RADIUS,
  ITEMS,
  hasLineOfSight,
  isItemId,
  traceOf,
  type FloorId,
  type WeaponFamily,
} from "@mystery/shared";
import type { CorpseState, ItemSlotState, PlayerState } from "../schema/GameState";
import { clueFor } from "./CorpseSystem";
import { sightBlockers } from "./DoorSystem";
import { clueOut, displayName, result, type ActionResult, type RoomContext } from "./RoomContext";

const FAMILY_WOUND: Record<WeaponFamily, string> = {
  FIREARM: "총상",
  BLADE: "자상·둔상",
  STRANGLE: "목에 졸린 자국(교살)",
  POISON: "외상 없음 — 독살 의심",
  EXPLOSIVE: "폭발에 의한 손상",
};

const FAMILY_HINT: Record<WeaponFamily, string> = {
  FIREARM: "총기류",
  BLADE: "날붙이·둔기",
  STRANGLE: "교살 도구",
  POISON: "독극물",
  EXPLOSIVE: "폭발물",
};

const CORPSE_STATE_JOBS = ["DOCTOR", "MED_STUDENT", "POLICE"];

export function consume(player: PlayerState, slot: ItemSlotState): void {
  if (slot.usesLeft < 0) return;
  slot.usesLeft -= 1;
  if (slot.usesLeft <= 0) {
    const index = player.inventory.findIndex((item) => item.uid === slot.uid);
    if (index >= 0) player.inventory.splice(index, 1);
  }
}

function reachCorpse(ctx: RoomContext, player: PlayerState, corpseId: unknown): CorpseState | string {
  const corpse = typeof corpseId === "string" ? ctx.state.corpses.get(corpseId) : undefined;
  if (!corpse || corpse.floor !== player.floor) return "가까운 시체가 없습니다.";
  if (Math.hypot(corpse.x - player.x, corpse.y - player.y) > INVESTIGATE_RADIUS) return "시체에 더 가까이(72px) 가야 합니다.";
  if (!hasLineOfSight(player.floor as FloorId, player.x, player.y, corpse.x, corpse.y, sightBlockers(ctx.state, player.floor))) {
    return "가로막혀 시체에 닿지 않습니다.";
  }
  return corpse;
}

/** 플레이어 대상 도구(몸상태·루미놀·몸수색·팔찌)의 거리 여유 */
const PLAYER_REACH_SLACK = 24;

export function reachPlayer(ctx: RoomContext, player: PlayerState, targetId: unknown): PlayerState | string {
  const target = typeof targetId === "string" ? ctx.state.players.get(targetId) : undefined;
  if (!target || !target.isAlive || target.sessionId === player.sessionId || target.floor !== player.floor) {
    return "맵에서 가까운 생존 플레이어를 먼저 선택하세요.";
  }
  // 둘 다 움직이는 사람이라 서버 위치가 화면보다 살짝 늦을 수 있다: 24px 여유를 둔다.
  if (Math.hypot(target.x - player.x, target.y - player.y) > INVESTIGATE_RADIUS + PLAYER_REACH_SLACK) return "대상에게 더 가까이(72px) 가야 합니다.";
  if (!hasLineOfSight(player.floor as FloorId, player.x, player.y, target.x, target.y, sightBlockers(ctx.state, player.floor))) {
    return "가로막혀 대상에게 닿지 않습니다.";
  }
  return target;
}

function familyOf(weaponId: string): WeaponFamily | undefined {
  return isItemId(weaponId) ? ITEMS[weaponId].family : undefined;
}

/** 돋보기 · 시체상태 · 독판별 · 증거인멸봉투 (시체 대상) */
export function useOnCorpse(ctx: RoomContext, player: PlayerState, slot: ItemSlotState, corpseId: unknown, now: number): ActionResult {
  const corpse = reachCorpse(ctx, player, corpseId);
  if (typeof corpse === "string") return result(corpse);
  const clue = clueFor(corpse.id);
  const family = clue ? familyOf(clue.weaponId) : undefined;
  const head = `${corpse.name}`;

  if (slot.itemId === "magnifier") {
    if (player.profileReady && player.job === "POLICE") return result("경찰은 돋보기를 사용할 수 없습니다.");
    const lines: string[] = [];
    if (corpse.droppedWeapon && isItemId(corpse.droppedWeapon)) lines.push(`시체 옆에 ${ITEMS[corpse.droppedWeapon].name}이(가) 버려져 있다.`);
    if (corpse.hasBloodPuddle) lines.push("바닥에 피웅덩이가 넓게 퍼져 있다.");
    if (!clue || clue.wiped) {
      lines.push("현장 흔적: 이상 없음.");
    } else {
      if (!corpse.hasBloodPuddle) lines.push("바닥에 핏자국은 없다.");
      if (clue.killerMud) lines.push("주변 바닥에 진흙 발자국이 찍혀 있다.");
      if (clue.killerDust) lines.push("누군가의 옷에서 떨어진 듯한 먼지가 보인다.");
      lines.push(`현장 흔적: ${traceOf(clue.weaponId).scene}.`);
      if (player.profileReady && player.job === "DETECTIVE" && family) lines.push(`[탐정] 흉기 계열 추정: ${FAMILY_HINT[family]}`);
    }
    const text = `[돋보기] ${head}: ${lines.join(" ")}`;
    return result(text, [clueOut(player.sessionId, text, now)]);
  }

  if (slot.itemId === "corpse_state") {
    if (!player.profileReady || !CORPSE_STATE_JOBS.includes(player.job)) return result("시체상태는 의사·의대생·경찰만 판독할 수 있습니다.");
    let text: string;
    if (corpse.droppedWeapon && isItemId(corpse.droppedWeapon) && (!clue || clue.wiped)) {
      text = `[시체상태] ${head}: 사인 총상 (옆에 ${ITEMS[corpse.droppedWeapon].name})`;
    } else if (!clue || clue.wiped || !family) {
      text = `[시체상태] ${head}: 시체 상태 이상 없음.`;
    } else if (player.job === "DOCTOR") {
      text = `[시체상태] ${head}: ${traceOf(clue.weaponId).body} (${FAMILY_WOUND[family]}) · 흉기 ${ITEMS[clue.weaponId].name}`;
    } else {
      text = `[시체상태] ${head}: ${traceOf(clue.weaponId).body} (${FAMILY_WOUND[family]})`;
    }
    if (clue && player.job === "MED_STUDENT") {
      const sec = Math.max(30, Math.round((now - clue.diedAt) / 30000) * 30);
      text += ` (사망 후 약 ${sec >= 60 ? `${Math.round(sec / 60)}분` : `${sec}초`} 경과 추정)`;
    }
    return result(text, [clueOut(player.sessionId, text, now)]);
  }

  if (slot.itemId === "poison_test") {
    if (!player.profileReady || player.job !== "DOCTOR") return result("독판별은 의사 전용입니다.");
    consume(player, slot);
    const text = clue && family === "POISON"
      ? `[독판별] ${head}: 독극물 반응 — ${ITEMS[clue.weaponId].name}`
      : `[독판별] ${head}: 독극물 반응 없음`;
    return result(text, [clueOut(player.sessionId, text, now)]);
  }

  if (slot.itemId === "evidence_bag") {
    consume(player, slot);
    corpse.hasBloodPuddle = false;
    if (clue) clue.wiped = true;
    return result(`${head} 주변의 피웅덩이와 흔적을 지웠습니다.`);
  }

  return result("시체에 쓸 수 없는 도구입니다.");
}

/** 몸상태 확인 · 루미놀 (플레이어 대상) */
export function useOnBody(ctx: RoomContext, player: PlayerState, slot: ItemSlotState, targetId: unknown, now: number): ActionResult {
  if (slot.itemId === "luminol" && (!player.profileReady || player.job !== "DOCTOR")) return result("루미놀 반응검사는 의사 전용입니다.");
  const target = reachPlayer(ctx, player, targetId);
  if (typeof target === "string") return result(target);
  consume(player, slot);
  const name = displayName(target);
  let text: string;
  if (slot.itemId === "luminol") {
    // 혈흔 3단계: 2 보임(hasBlood) · 1 씻음(hadBloodEver) · 0 없음. 루미놀은 1단계까지 잡는다.
    text = target.hasBlood
      ? `[루미놀] ${name}: 양성 — 옷에 혈흔이 그대로 묻어 있다.`
      : ctx.hadBloodEver.has(target.sessionId)
        ? `[루미놀] ${name}: 양성 — 씻어낸 혈흔 반응이 나타났다.`
        : `[루미놀] ${name}: 음성 — 혈흔 반응 없음.`;
  } else {
    const yn = (v: boolean) => (v ? "있음" : "없음");
    text = `[몸상태] ${name}: 혈흔 ${yn(target.hasBlood)} · 흙 ${yn(target.hasMud)} · 먼지 ${yn(target.hasDust)} · 옷 젖음 ${yn(target.isWet)}`;
  }
  return result(text, [clueOut(player.sessionId, text, now)]);
}
