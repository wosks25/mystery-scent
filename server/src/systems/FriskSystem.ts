import { ITEMS, isItemId } from "@mystery/shared";
import type { ItemSlotState, PlayerState } from "../schema/GameState";
import { consume, reachPlayer } from "./InvestigationSystem";
import { clueOut, displayName, result, type ActionResult, type Outbound, type RoomContext } from "./RoomContext";

export const FRISK_VIEW_MS = 8000;
const COOP_TIMEOUT_MS = 15000;

/** 남성이 여성을 일반 몸수색하는 것만 금지 (여성 몸수색 면역) */
export function friskAllowed(actor: PlayerState, target: PlayerState): boolean {
  return !(actor.gender === "MALE" && target.gender === "FEMALE");
}

function evidenceOf(target: PlayerState): string[] {
  const found: string[] = [];
  for (const slot of target.inventory) {
    if (!isItemId(slot.itemId)) continue;
    const def = ITEMS[slot.itemId];
    if (def.category === "MURDER_WEAPON" || def.category === "EVIDENCE") found.push(def.name);
  }
  return found;
}

function performFrisk(actor: PlayerState, target: PlayerState, slot: ItemSlotState, now: number): ActionResult {
  consume(actor, slot);
  const items = evidenceOf(target);
  const name = displayName(target);
  const text = `[몸수색] ${name}: ${items.length ? items.join(", ") : "살해도구·증거품 없음"}`;
  const out: Outbound[] = [
    { to: actor.sessionId, type: "friskResult", payload: { targetName: name, items, until: now + FRISK_VIEW_MS } },
    clueOut(actor.sessionId, text, now),
    { to: target.sessionId, type: "notice", payload: { text: `${displayName(actor)}님이 당신을 몸수색했습니다.` } },
  ];
  return result(`${name}을(를) 몸수색했습니다.`, out);
}

export function useFrisk(ctx: RoomContext, actor: PlayerState, slot: ItemSlotState, targetId: unknown, now: number): ActionResult {
  const target = reachPlayer(ctx, actor, targetId);
  if (typeof target === "string") return result(target);
  if (friskAllowed(actor, target)) return performFrisk(actor, target, slot, now);
  if (!actor.profileReady || actor.job !== "POLICE") {
    return result("여성은 일반 몸수색 면역입니다. 여성 플레이어나 경찰의 협조요청으로만 수색할 수 있습니다.");
  }
  ctx.coop.set(target.sessionId, { policeId: actor.sessionId, slotUid: slot.uid, expires: now + COOP_TIMEOUT_MS });
  return result(`${displayName(target)}에게 몸수색 협조요청을 보냈습니다.`, [
    { to: target.sessionId, type: "coopRequest", payload: { fromName: displayName(actor), expires: now + COOP_TIMEOUT_MS } },
  ]);
}

/** 협조요청 응답. 수락하면 성별과 무관하게 수색이 진행된다. */
export function replyCoop(ctx: RoomContext, target: PlayerState, accept: unknown, now: number): ActionResult {
  const req = ctx.coop.get(target.sessionId);
  ctx.coop.delete(target.sessionId);
  if (!req || req.expires < now) return result("만료된 협조요청입니다.");
  const police = ctx.state.players.get(req.policeId);
  const slot = police?.inventory.find((item) => item.uid === req.slotUid && item.itemId === "frisk");
  if (!police || !police.isAlive || !slot) return result("협조요청이 취소되었습니다.");
  // 요청한 뒤 상대가 죽거나 둘이 멀어졌으면 수색할 수 없다 (일반 몸수색과 같은 조건)
  const reach = reachPlayer(ctx, police, target.sessionId);
  if (accept === true && typeof reach === "string") {
    return result("경찰과 떨어져 있어 협조요청이 취소되었습니다.", [
      { to: police.sessionId, type: "notice", payload: { text: `${displayName(target)}님에게 닿지 않아 몸수색 협조요청이 취소되었습니다. 도구는 그대로 남아 있습니다.` } },
    ]);
  }
  if (accept !== true) {
    return result("협조요청을 거절했습니다.", [
      { to: police.sessionId, type: "notice", payload: { text: `${displayName(target)}님이 몸수색 협조요청을 거절했습니다.` } },
    ]);
  }
  const done = performFrisk(police, target, slot, now);
  return result("협조요청을 수락했습니다.", [...done.out, { to: police.sessionId, type: "notice", payload: { text: done.notice } }]);
}
