import type { ItemId } from "./items";

/**
 * 흔적 종류 (원작 추리게임 시리즈의 "흔적 종류 표" 방식).
 * 흉기마다 흔적 종류 하나가 남고, 시체상태·돋보기는 그 흔적을 서로 다른 면에서 읽는다.
 * 여러 흉기가 같은 흔적을 공유해 도구 하나로는 흉기가 확정되지 않는다.
 * 실제 문구는 investigationTexts.ts.
 */
export type TraceKind = "gun" | "crossbow" | "blunt" | "strangle" | "wire" | "blade" | "slash" | "saw" | "bomb" | "none";

export const TRACE_KIND: Partial<Record<ItemId, TraceKind>> = {
  pistol: "gun",
  machine_gun: "gun",
  rifle: "gun",
  shotgun: "gun",
  crossbow: "crossbow",
  baseball_bat: "blunt",
  pipe: "blunt",
  revolver: "gun",
  fist: "blunt",
  hammer: "blunt",
  wrench: "blunt",
  rope: "strangle",
  necktie: "strangle",
  choke: "strangle",
  fishing_line: "wire",
  wire: "wire",
  knife: "blade",
  dagger: "blade",
  jackknife: "blade",
  katana: "slash",
  chainsaw: "saw",
  time_bomb: "bomb",
  remote_bomb: "bomb",
  gas_blast: "bomb",
  grenade: "bomb",
  // 독극물(아세틸콜린 포함)·드라이아이스는 외상이 없다 (독판별만 종류를 알려준다)
};

/** 흉기 → 흔적 종류. 독·드라이아이스·모르는 흉기·증거인멸된 시체는 "none". */
export function traceKindOf(weaponId: string | undefined, wiped = false): TraceKind {
  if (!weaponId || wiped) return "none";
  return TRACE_KIND[weaponId as ItemId] ?? "none";
}
