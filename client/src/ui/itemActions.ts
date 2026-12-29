import {
  CONTACT_RANGE,
  INVESTIGATE_RADIUS,
  ITEMS,
  MELEE_RANGE,
  isItemId,
  type InventorySlotView,
  type ItemDef,
  type PlayerView,
  type RoomView,
} from "@mystery/shared";
import { eventBus, type SelectedActor } from "../bridge/EventBus";

/** 가방·퀵슬롯이 함께 쓰는 아이템 사용 규칙 */
export const CORPSE_TOOLS = new Set(["magnifier", "corpse_state", "poison_test", "evidence_bag", "coagulant"]);
export const PLAYER_TOOLS = new Set(["luminol", "frisk", "e_bracelet"]);
/** 가방에 있기만 하면 효과가 나는 아이템 — 사용 버튼 대신 상태만 표시 */
export const PASSIVES = new Set(["silencer", "laser_sight"]);
/** 방 안에 설치하는 무기 (대상 없음) */
const PLACED = new Set(["time_bomb", "remote_bomb", "dry_ice", "gas_blast", "grenade"]);

export interface UseContext {
  room: RoomView;
  me: PlayerView;
  isKiller: boolean;
  selected: SelectedActor | null;
  hasRemoteBomb: boolean;
  /** 살인 쿨타임이 남은 초 */
  killWait: number;
}

export function nearestCorpse(room: RoomView, me: PlayerView): string {
  let best = "";
  let bestDist = INVESTIGATE_RADIUS;
  for (const corpse of room.corpses) {
    if (!corpse.inSight || corpse.floor !== me.floor) continue;
    const d = Math.hypot(corpse.x - me.x, corpse.y - me.y);
    if (d <= bestDist) {
      best = corpse.id;
      bestDist = d;
    }
  }
  return best;
}

/** 내 주변에서 가장 가까운 살아 있는 NPC·플레이어 (range 안, 화면에 보이는 대상만) */
export function nearestActor(room: RoomView, me: PlayerView, range: number, playersOnly = false): SelectedActor | null {
  let best: SelectedActor | null = null;
  let bestDist = range;
  for (const p of room.players) {
    if (p.sessionId === me.sessionId || !p.isAlive || !p.inSight || p.floor !== me.floor) continue;
    const d = Math.hypot(p.x - me.x, p.y - me.y);
    if (d <= bestDist) {
      bestDist = d;
      best = { type: "player", id: p.sessionId, name: p.nickname };
    }
  }
  if (!playersOnly) {
    for (const n of room.npcs) {
      if (!n.isAlive || !n.inSight || n.floor !== me.floor) continue;
      const d = Math.hypot(n.x - me.x, n.y - me.y);
      if (d <= bestDist) {
        bestDist = d;
        best = { type: "npc", id: n.id, name: n.name };
      }
    }
  }
  return best;
}

/** 붙어 있는 생존 플레이어 (훔치기·넘기기 대상). 선택한 플레이어가 있으면 그 사람. */
export function contactTarget(ctx: UseContext): SelectedActor | null {
  if (ctx.selected?.type === "player") return ctx.selected;
  return nearestActor(ctx.room, ctx.me, CONTACT_RANGE + 24, true);
}

export function itemDef(slot: InventorySlotView): ItemDef | null {
  return isItemId(slot.itemId) ? ITEMS[slot.itemId] : null;
}

/** 지금 이 칸을 쓸 수 없으면 이유, 쓸 수 있으면 null */
export function blockedReason(slot: InventorySlotView, ctx: UseContext): string | null {
  const def = itemDef(slot);
  if (!def) return "알 수 없는 아이템";
  const playing = ctx.room.phase === "PLAYING";
  const inGame = playing || ctx.room.phase === "DEDUCTION";
  if (!ctx.me.isAlive || !inGame) return "지금은 쓸 수 없습니다.";
  if (PASSIVES.has(def.id)) return "가방에 있으면 저절로 효과가 납니다.";
  if (def.category === "EVIDENCE") return "증거품이라 쓸 수 없습니다.";
  if (def.category === "MURDER_WEAPON") {
    if (!ctx.isKiller) return "시민은 살해도구를 쓸 수 없습니다.";
    if (!playing) return "지금은 쓸 수 없습니다.";
    const detonate = def.id === "remote_bomb" && ctx.hasRemoteBomb;
    if (ctx.killWait > 0 && !detonate) return `살인 쿨타임 ${ctx.killWait}초`;
  }
  return null;
}

/**
 * 아이템 사용. 대상이 필요한 도구는 선택한 대상을 쓰고,
 * 선택이 없으면 사거리 안에서 가장 가까운 대상을 자동으로 고른다 (빠른 살해).
 * 항상 true (처리됨).
 */
export function useSlot(slot: InventorySlotView, ctx: UseContext): boolean {
  const def = itemDef(slot);
  if (!def) return false;
  const reason = blockedReason(slot, ctx);
  if (reason) {
    eventBus.emit("notice", { text: reason });
    return true;
  }
  if (CORPSE_TOOLS.has(def.id)) {
    const corpseId = nearestCorpse(ctx.room, ctx.me);
    if (!corpseId) eventBus.emit("notice", { text: "가까이에 조사할 시체가 없습니다." });
    else eventBus.emit("ui:useItem", { slotUid: slot.uid, targetType: "corpse", targetId: corpseId });
    return true;
  }
  if (PLAYER_TOOLS.has(def.id)) {
    // 선택해 둔 사람이 사거리 안에 있으면 그 사람, 아니면 바로 옆 사람을 자동으로 고른다.
    const picked = ctx.selected?.type === "player" ? ctx.room.players.find((p) => p.sessionId === ctx.selected!.id) : undefined;
    const pickedNear = picked && picked.isAlive && picked.floor === ctx.me.floor
      && Math.hypot(picked.x - ctx.me.x, picked.y - ctx.me.y) <= INVESTIGATE_RADIUS + 8;
    const target = pickedNear ? ctx.selected : nearestActor(ctx.room, ctx.me, INVESTIGATE_RADIUS + 8, true);
    if (!target) eventBus.emit("notice", { text: "플레이어에게 더 가까이(72px) 붙으세요." });
    else eventBus.emit("ui:useItem", { slotUid: slot.uid, targetType: "player", targetId: target.id });
    return true;
  }
  if (def.category === "MURDER_WEAPON" && !PLACED.has(def.id)) {
    const target = ctx.selected ?? nearestActor(ctx.room, ctx.me, def.range ?? MELEE_RANGE);
    if (!target) {
      eventBus.emit("notice", { text: def.range && def.range > MELEE_RANGE ? "사거리 안에 대상이 없습니다." : "대상에게 더 가까이 가세요." });
      return true;
    }
    eventBus.emit("ui:useItem", { slotUid: slot.uid, targetType: target.type, targetId: target.id });
    return true;
  }
  eventBus.emit("ui:useItem", { slotUid: slot.uid, targetType: ctx.selected?.type ?? "none", targetId: ctx.selected?.id ?? "" });
  return true;
}

/** 훔치기 (F) */
/** 몸상태 확인 (T): 모두가 가진 기능. 선택한 사람이 가까우면 그 사람, 아니면 바로 옆 사람 */
export function bodyCheckNearby(ctx: UseContext): void {
  const picked = ctx.selected?.type === "player" ? ctx.room.players.find((p) => p.sessionId === ctx.selected!.id) : undefined;
  const pickedNear = picked && picked.isAlive && picked.floor === ctx.me.floor
    && Math.hypot(picked.x - ctx.me.x, picked.y - ctx.me.y) <= INVESTIGATE_RADIUS + 8;
  const target = pickedNear ? ctx.selected : nearestActor(ctx.room, ctx.me, INVESTIGATE_RADIUS + 8, true);
  if (!target) {
    eventBus.emit("notice", { text: "몸상태를 보려면 플레이어에게 더 가까이(72px) 붙으세요." });
    return;
  }
  eventBus.emit("ui:bodyCheck", { targetId: target.id });
}

export function stealNearby(ctx: UseContext): void {
  const target = contactTarget(ctx);
  if (!target) {
    eventBus.emit("notice", { text: "훔치려면 플레이어에게 바짝 붙으세요." });
    return;
  }
  eventBus.emit("ui:steal", { targetId: target.id });
}

/** 넘기기 (R): 퀵슬롯에서 고른 아이템을 붙어 있는 플레이어에게 */
export function giveNearby(slot: InventorySlotView | undefined, ctx: UseContext): void {
  if (!slot) {
    eventBus.emit("notice", { text: "넘길 아이템을 퀵슬롯에서 먼저 고르세요." });
    return;
  }
  if (slot.equipped) {
    eventBus.emit("notice", { text: "착용 중인 아이템은 넘길 수 없습니다." });
    return;
  }
  const target = contactTarget(ctx);
  if (!target) {
    eventBus.emit("notice", { text: "넘기려면 플레이어에게 바짝 붙으세요." });
    return;
  }
  eventBus.emit("ui:give", { targetId: target.id, slotUid: slot.uid });
}

/** 아이템 버튼 글자 */
export function buttonLabel(itemId: string, equipped: boolean, hasRemoteBomb: boolean, weaponBlocked: boolean): string {
  if (weaponBlocked) return "사용 불가";
  if (itemId === "bloody_raincoat") return "착용 불가";
  if (itemId === "raincoat") return equipped ? "벗기" : "착용";
  if (PASSIVES.has(itemId)) return "소지 중";
  if (itemId === "button" || itemId === "empty_vial") return "증거품";
  if (itemId === "e_bracelet") return "팔찌 채우기";
  if (itemId === "time_bomb" || itemId === "dry_ice" || itemId === "gas_blast" || itemId === "grenade" || itemId === "camera") return "설치";
  if (itemId === "tape") return "재생";
  if (itemId === "pepper_spray") return "뿌리기";
  if (itemId === "coagulant") return "피 멈추기";
  if (itemId === "remote_bomb") return hasRemoteBomb ? "기폭" : "설치";
  if (CORPSE_TOOLS.has(itemId)) return itemId === "evidence_bag" ? "현장 인멸" : "시체 조사";
  if (PLAYER_TOOLS.has(itemId)) return itemId === "frisk" ? "몸수색" : "대상 검사";
  return "사용";
}
