import {
  INVESTIGATE_RADIUS,
  ITEMS,
  hasLineOfSight,
  CORPSE_STATE_TEXTS,
  POISON_TEST_TEXTS,
  isItemId,
  magnifierText,
  traceKindOf,
  type FloorId,
} from "@mystery/shared";
import type { CorpseState, ItemSlotState, PlayerState } from "../schema/GameState";
import { clueFor } from "./CorpseSystem";
import { sightBlockers } from "./DoorSystem";
import { clueOut, displayName, result, type ActionResult, type RoomContext } from "./RoomContext";

/** 돋보기는 현장 감식이 몸에 밴 직업만 (원작 향수처럼 좁힘) */
const MAGNIFIER_JOBS = ["POLICE", "DETECTIVE", "MED_STUDENT", "FORENSIC"];
const CORPSE_STATE_JOBS = ["DOCTOR", "MED_STUDENT", "POLICE", "FORENSIC"];

/** 의대생: 사망 시점을 대략 세 구간으로만 짐작한다 */
function detectiveElapsed(diedAt: number, now: number): string {
  const sec = (now - diedAt) / 1000;
  if (sec < 60) return "방금 전";
  if (sec < 120) return "1분 전쯤";
  return "오래전";
}

function elapsedHint(diedAt: number, now: number): string {
  const sec = (now - diedAt) / 1000;
  if (sec < 60) return "방금 전";
  if (sec < 180) return "조금 전";
  return "오래전";
}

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


/** 돋보기 · 시체상태 · 독판별 · 증거인멸봉투 (시체 대상) */
export function useOnCorpse(ctx: RoomContext, player: PlayerState, slot: ItemSlotState, corpseId: unknown, now: number): ActionResult {
  const corpse = reachCorpse(ctx, player, corpseId);
  if (typeof corpse === "string") return result(corpse);
  const clue = clueFor(corpse.id);
  const head = `${corpse.name}`;

  if (slot.itemId === "magnifier") {
    if (!player.profileReady || !MAGNIFIER_JOBS.includes(player.job)) return result("돋보기는 경찰·탐정·의대생·감식반만 쓸 수 있습니다.");
    const lines: string[] = [];
    if (corpse.droppedWeapon && isItemId(corpse.droppedWeapon)) lines.push(`시체 옆에 ${ITEMS[corpse.droppedWeapon].name}이(가) 버려져 있다.`);
    if (corpse.hasBloodPuddle) lines.push("바닥에 피웅덩이가 넓게 퍼져 있다.");
    const trace = traceKindOf(clue?.weaponId, !clue || clue.wiped);
    if (clue && !clue.wiped) {
      if (!corpse.hasBloodPuddle) lines.push("바닥에 핏자국은 없다.");
      if (clue.killerMud) lines.push("주변 바닥에 진흙 발자국이 찍혀 있다.");
      if (clue.killerDust) lines.push("누군가의 옷에서 떨어진 듯한 먼지가 보인다.");
    }
    lines.push(magnifierText(corpse.floor as FloorId, corpse.x, corpse.y, trace));
    if (clue?.profileLine && !clue.wiped) lines.push(`[현장 추가 단서] ${clue.profileLine}`);
    // 탐정: 범행 경과 시간 구간 (방금 전 / 1분 전쯤 / 오래전)
    if (clue && player.job === "DETECTIVE") lines.push(`[경과 시간] 범행은 ${detectiveElapsed(clue.diedAt, now)}에 일어난 것 같다.`);
    const text = `[돋보기] ${head}: ${lines.join(" ")}`;
    return result(text, [clueOut(player.sessionId, text, now)]);
  }

  if (slot.itemId === "corpse_state") {
    if (!player.profileReady || !CORPSE_STATE_JOBS.includes(player.job)) return result("시체상태는 의사·의대생·경찰·감식반만 판독할 수 있습니다.");
    // 직업과 상관없이 같은 문구. 증거인멸됐어도 버려진 총이 있으면 총상은 숨길 수 없다.
    const wipedGun = corpse.droppedWeapon && isItemId(corpse.droppedWeapon) && (!clue || clue.wiped) && traceKindOf(corpse.droppedWeapon) !== "none";
    const trace = wipedGun ? traceKindOf(corpse.droppedWeapon) : traceKindOf(clue?.weaponId, !clue || clue.wiped);
    let text = `[시체상태] ${head}: ${CORPSE_STATE_TEXTS[trace]}`;
    if (clue && player.job === "MED_STUDENT") text += ` (사망 시점: ${elapsedHint(clue.diedAt, now)})`;
    return result(text, [clueOut(player.sessionId, text, now)]);
  }

  if (slot.itemId === "poison_test") {
    if (!player.profileReady || player.job !== "DOCTOR") return result("독판별은 의사 전용입니다.");
    consume(player, slot);
    const weapon = clue?.weaponId;
    const key = weapon === "cyanide" || weapon === "strychnine" || weapon === "ttx" || weapon === "acetylcholine" || weapon === "dry_ice" ? weapon : "none";
    const text = `[독판별] ${head}: ${POISON_TEST_TEXTS[key]}`;
    return result(text, [clueOut(player.sessionId, text, now)]);
  }

  if (slot.itemId === "evidence_bag") {
    // 수사 단서(흉기 흔적·진흙·먼지·현장 추가 단서)만 지운다. 피웅덩이는 그대로 남는다.
    if (clue?.wiped) return result(`${head}의 흔적은 이미 지워져 있습니다.`);
    consume(player, slot);
    if (clue) clue.wiped = true;
    return result(`${head} 주변의 수사 단서를 지웠습니다. 피웅덩이는 그대로 남아 있습니다.`);
  }

  if (slot.itemId === "coagulant") {
    if (!corpse.hasBloodPuddle) return result(`${head}의 피는 이미 멎어 있습니다.`);
    consume(player, slot);
    corpse.hasBloodPuddle = false;
    return result(`${head}에게 응고제를 사용하여 피를 멈추게 했습니다.`);
  }

  return result("시체에 쓸 수 없는 도구입니다.");
}

/** 루미놀 (플레이어 대상). 몸상태 확인은 아이템이 아니라 passiveBodyCheck (T키). */
export function useOnBody(ctx: RoomContext, player: PlayerState, slot: ItemSlotState, targetId: unknown, now: number): ActionResult {
  if (slot.itemId === "luminol" && (!player.profileReady || (player.job !== "DOCTOR" && player.job !== "FORENSIC"))) return result("루미놀 반응검사는 의사·감식반만 쓸 수 있습니다.");
  const target = reachPlayer(ctx, player, targetId);
  if (typeof target === "string") return result(target);
  consume(player, slot);
  const name = displayName(target);
  // 혈흔 3단계: 2 보임(hasBlood) · 1 씻음(hadBloodEver) · 0 없음. 루미놀은 1단계까지 잡는다.
  const text = target.hasBlood
    ? `[루미놀] ${name}: 양성 — 옷에 혈흔이 그대로 묻어 있다.`
    : ctx.hadBloodEver.has(target.sessionId)
      ? `[루미놀] ${name}: 양성 — 씻어낸 혈흔 반응이 나타났다.`
      : `[루미놀] ${name}: 음성 — 혈흔 반응 없음.`;
  return result(text, [clueOut(player.sessionId, text, now)]);
}

/** 몸상태 확인: 아이템이 아니라 모두가 가진 기능 (T키). 15초마다 한 번. */
export const BODY_CHECK_COOLDOWN_MS = 15_000;
/** 탐정은 몸상태 확인이 빠르다 */
export const DETECTIVE_BODY_CHECK_COOLDOWN_MS = 7_000;
const bodyCheckReady = new WeakMap<RoomContext, Map<string, number>>();

export function passiveBodyCheck(ctx: RoomContext, player: PlayerState, targetId: unknown, now: number): ActionResult {
  if (!player.isAlive) return result("유령은 몸상태를 확인할 수 없습니다.");
  const phase = ctx.state.phase;
  if (phase !== "PLAYING" && phase !== "DEDUCTION") return result("게임 중에만 쓸 수 있습니다.");
  let ready = bodyCheckReady.get(ctx);
  if (!ready) bodyCheckReady.set(ctx, (ready = new Map()));
  const at = ready.get(player.sessionId) ?? 0;
  if (now < at) return result(`몸상태 확인은 ${Math.ceil((at - now) / 1000)}초 뒤에 다시 할 수 있습니다.`);
  const target = reachPlayer(ctx, player, targetId);
  if (typeof target === "string") return result(target);
  const cooldown = player.profileReady && player.job === "DETECTIVE" ? DETECTIVE_BODY_CHECK_COOLDOWN_MS : BODY_CHECK_COOLDOWN_MS;
  ready.set(player.sessionId, now + cooldown);
  const yn = (v: boolean) => (v ? "있음" : "없음");
  const text = `[몸상태] ${displayName(target)}: 혈흔 ${yn(target.hasBlood)} · 흙 ${yn(target.hasMud)} · 먼지 ${yn(target.hasDust)} · 옷 젖음 ${yn(target.isWet)}`;
  return result(text, [
    clueOut(player.sessionId, text, now),
    { to: player.sessionId, type: "bodyCheckCooldown", payload: { until: now + cooldown } },
  ]);
}
