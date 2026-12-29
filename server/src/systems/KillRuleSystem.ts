import { ITEMS, isItemId, type ItemDef, type PlayerKillMode } from "@mystery/shared";
import type { PlayerState } from "../schema/GameState";

export type KillVerdict = { ok: true } | { ok: false; reason: string };

/** 방 규칙: FORBIDDEN 이면 플레이어 살해 불가 (NPC 만). ALLOWED 면 횟수 제한 없음. */
export function evaluatePlayerKill(mode: PlayerKillMode): KillVerdict {
  if (mode === "FORBIDDEN") {
    return { ok: false, reason: "이 방은 플레이어 살인이 금지된 모드입니다. NPC만 노릴 수 있습니다." };
  }
  return { ok: true };
}

export function hasItem(player: PlayerState, itemId: string): boolean {
  return player.inventory.some((slot) => slot.itemId === itemId);
}

function holdsFirearm(player: PlayerState): boolean {
  return player.inventory.some((slot) => isItemId(slot.itemId) && ITEMS[slot.itemId].family === "FIREARM");
}

/**
 * 근접(날붙이·둔기·교살) 플레이어 살해 방어 규칙.
 * - 군인: 모든 직접 살해 면역 (폭탄·드라이아이스 같은 방 단위 살해로만 사망, WeaponSystem 에서 먼저 막음)
 * - 총기 소지자: 근접 플살 면역. 단 살인마가 군인이면 총기 소지자도 근접 살해 가능
 */
export function meleeImmunity(actor: PlayerState, target: PlayerState): KillVerdict {
  if (target.job === "SOLDIER") return { ok: false, reason: "군인은 근접으로 살해할 수 없습니다. (독·저격·폭탄·드라이아이스만 가능)" };
  if (holdsFirearm(target) && actor.job !== "SOLDIER") return { ok: false, reason: "총기를 가진 사람은 근접으로 살해할 수 없습니다." };
  return { ok: true };
}

/**
 * 장거리 저격 자격.
 * - 석궁: 남성만
 * - 기관총·소총: 군인·경찰 기본, 그 외 직업은 레이저사이트 소지 시
 */
export function canSnipe(actor: PlayerState, def: ItemDef): KillVerdict {
  if (def.snipe === "CROSSBOW") {
    return actor.gender === "MALE" ? { ok: true } : { ok: false, reason: "여성은 석궁 장거리 저격을 할 수 없습니다. 더 가까이(180px) 가세요." };
  }
  if (def.snipe === "RIFLE") {
    if (actor.job === "SOLDIER" || actor.job === "POLICE" || hasItem(actor, "laser_sight")) return { ok: true };
    return { ok: false, reason: "저격하려면 군인·경찰이거나 레이저사이트가 있어야 합니다. 더 가까이(180px) 가세요." };
  }
  return { ok: false, reason: "저격할 수 없는 무기입니다." };
}
