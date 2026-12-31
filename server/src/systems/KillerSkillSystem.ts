import {
  CONTACT_RANGE,
  ITEMS,
  POLICE_BLOCK_RADIUS,
  STEALTH_MS,
  STEAL_COOLDOWN_MS,
  bagLimit,
  hasLineOfSight,
  isItemId,
  type FloorId,
} from "@mystery/shared";
import type { PlayerState } from "../schema/GameState";
import { hasPlantedBomb } from "./BombSystem";
import { sightBlockers } from "./DoorSystem";
import { totalDeaths } from "./PhaseSystem";
import { displayName, result, type ActionResult, type RoomContext } from "./RoomContext";

function isKiller(ctx: RoomContext, player: PlayerState): boolean {
  return ctx.killers.get(player.sessionId) === true;
}

/** 살인마 역할을 포기할 수 없는 이유. 포기할 수 있으면 null. 이미 독·폭탄을 썼으면 시민이 된 뒤 사람이 죽으므로 막는다. */
export function forfeitBlock(ctx: RoomContext, player: PlayerState): string | null {
  if (ctx.state.phase !== "PLAYING") return "게임 중에만 할 수 있습니다.";
  if (!isKiller(ctx, player)) return "살인마만 할 수 있습니다.";
  if (totalDeaths(ctx) > 0) return "첫 살인을 한 뒤에는 포기할 수 없습니다.";
  const poisoned = [...ctx.poisons.values()].some((p) => p.killerId === player.sessionId);
  if (poisoned || hasPlantedBomb(ctx.bombs, player.sessionId)) return "독이나 폭탄을 쓴 뒤에는 포기할 수 없습니다.";
  return null;
}

/** 주변(같은 층, 반경 320px, 시야 안)에 살인마 본인이 아닌 경찰이 있으면 true. 살인마가 경찰이면 예외. */
export function policeNearby(ctx: RoomContext, actor: PlayerState): boolean {
  if (actor.job === "POLICE") return false;
  const blockers = sightBlockers(ctx.state, actor.floor);
  for (const p of ctx.state.players.values()) {
    if (p === actor || !p.isAlive || p.job !== "POLICE" || p.floor !== actor.floor) continue;
    if (Math.hypot(p.x - actor.x, p.y - actor.y) > POLICE_BLOCK_RADIUS) continue;
    if (hasLineOfSight(actor.floor as FloorId, actor.x, actor.y, p.x, p.y, blockers)) return true;
  }
  return false;
}

function reachContact(ctx: RoomContext, actor: PlayerState, targetId: unknown): PlayerState | string {
  if (!isKiller(ctx, actor)) return "살인마만 할 수 있는 행동입니다.";
  if (!actor.isAlive || ctx.state.phase !== "PLAYING") return "지금은 할 수 없습니다.";
  const target = typeof targetId === "string" ? ctx.state.players.get(targetId) : undefined;
  if (!target || !target.isAlive || target === actor || target.floor !== actor.floor) return "맵에서 붙어 있는 생존 플레이어를 선택하세요.";
  if (Math.hypot(target.x - actor.x, target.y - actor.y) > CONTACT_RANGE) return "대상에게 바짝 붙어야 합니다.";
  if (policeNearby(ctx, actor)) return "주변에 경찰이 있어 들킬 것 같습니다.";
  return target;
}

function cooldownLeft(ctx: RoomContext, actor: PlayerState, now: number): string | null {
  const readyAt = ctx.stealReadyAt.get(actor.sessionId) ?? 0;
  if (now >= readyAt) return null;
  const sec = Math.ceil((readyAt - now) / 1000);
  const text = sec >= 60 ? `${Math.floor(sec / 60)}분 ${sec % 60}초` : `${sec}초`;
  return `훔치기·넘기기는 ${text} 뒤에 다시 할 수 있습니다.`;
}

/** 넘기기: 내 아이템을 상대 가방에 몰래 넣는다. (누명 씌우기) 훔치기와 대기시간을 함께 쓴다. */
export function giveItem(ctx: RoomContext, actor: PlayerState, targetId: unknown, slotUid: unknown, now: number): ActionResult {
  const target = reachContact(ctx, actor, targetId);
  if (typeof target === "string") return result(target);
  const wait = cooldownLeft(ctx, actor, now);
  if (wait) return result(wait);
  const index = actor.inventory.findIndex((slot) => slot.uid === slotUid);
  const slot = actor.inventory[index];
  if (!slot || !isItemId(slot.itemId)) return result("넘길 아이템을 찾을 수 없습니다.");
  if (target.inventory.length >= bagLimit(target.job, target.profileReady)) return result("상대 가방이 가득 찼습니다.");
  actor.inventory.splice(index, 1);
  slot.equipped = false;
  target.inventory.push(slot);
  ctx.stealReadyAt.set(actor.sessionId, now + STEAL_COOLDOWN_MS);
  return result(`${displayName(target)}의 가방에 ${ITEMS[slot.itemId].name}을(를) 몰래 넣었습니다.`);
}

/** 훔치기: 상대 가방에서 무작위 아이템 1개를 몰래 가져온다. 착용 중인 비옷은 제외. */
export function stealItem(ctx: RoomContext, actor: PlayerState, targetId: unknown, now: number, rng = Math.random): ActionResult {
  const target = reachContact(ctx, actor, targetId);
  if (typeof target === "string") return result(target);
  const wait = cooldownLeft(ctx, actor, now);
  if (wait) return result(wait);
  if (actor.inventory.length >= bagLimit(actor.job, actor.profileReady)) return result("내 가방이 가득 찼습니다.");
  const candidates = target.inventory.filter((slot) => !slot.equipped);
  if (candidates.length === 0) return result("훔칠 만한 물건이 없습니다.");
  const slot = candidates[Math.floor(rng() * candidates.length)]!;
  target.inventory.splice(target.inventory.indexOf(slot), 1);
  actor.inventory.push(slot);
  ctx.stealReadyAt.set(actor.sessionId, now + STEAL_COOLDOWN_MS);
  const name = isItemId(slot.itemId) ? ITEMS[slot.itemId].name : "아이템";
  return result(`${displayName(target)}에게서 ${name}을(를) 몰래 훔쳤습니다.`);
}

/**
 * 은신 토글 (C 키).
 * - 은신 중이면 즉시 해제한다. (해제 후 다시 은신할 수는 없다.)
 * - 살인 직후 30초 안이면 은신을 시작한다. 지속시간(30초)이 지나면 시간 비교로 자동 해제된다.
 */
export function toggleStealth(ctx: RoomContext, actor: PlayerState, now: number): ActionResult {
  if (!isKiller(ctx, actor) || !actor.isAlive) return result("은신할 수 없습니다.");
  if (isStealthed(ctx, actor.sessionId, now)) {
    ctx.stealthUntil.delete(actor.sessionId);
    return result("은신을 해제했습니다.", [
      { to: actor.sessionId, type: "stealth", payload: { offerUntil: 0, stealthUntil: 0 } },
    ]);
  }
  const offer = ctx.stealthOffers.get(actor.sessionId) ?? 0;
  ctx.stealthOffers.delete(actor.sessionId);
  if (now > offer) return result("은신할 수 있는 시간이 지났습니다.");
  const until = now + STEALTH_MS;
  ctx.stealthUntil.set(actor.sessionId, until);
  return result("30초간 은신합니다. 다시 C를 누르면 해제됩니다. 모습과 발자국은 안 보이지만 자동문 열림·문소리·밟아서 묻는 피는 그대로 남고, 플레이어 감시에도 잡힙니다.", [
    { to: actor.sessionId, type: "stealth", payload: { offerUntil: 0, stealthUntil: until } },
  ]);
}

export function isStealthed(ctx: RoomContext, playerId: string, now: number): boolean {
  return (ctx.stealthUntil.get(playerId) ?? 0) > now;
}
