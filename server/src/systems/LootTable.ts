import {
  FARM_DEDUCTION_TOOLS,
  FARM_SUPPORT_ITEMS,
  FARM_SUPPORT_RATE,
  FARM_WEAPON_RATE,
  START_ONLY_WEAPONS,
  WEAPON_CLASS_ITEMS,
  rollWeaponClass,
  type ItemId,
  type WeaponClass,
} from "@mystery/shared";

/** 분류 안에서 무기 하나: 그 자리의 물건 목록(themed)에 있으면 거기서, 없으면 분류 전체에서 */
export function pickWeapon(cls: WeaponClass, preferred: readonly ItemId[], allowStartOnly: boolean): ItemId {
  const all = WEAPON_CLASS_ITEMS[cls].filter((id) => allowStartOnly || !START_ONLY_WEAPONS.includes(id));
  const themed = preferred.filter((id) => all.includes(id));
  const from = themed.length > 0 ? themed : all;
  return from[Math.floor(Math.random() * from.length)]!;
}

/** 같은 분류 안에서는 그 자리에 어울리는 물건(themed)을 반쯤 먼저 고른다 */
function pickFrom(all: readonly ItemId[], themed: readonly ItemId[]): ItemId {
  const own = themed.filter((id) => all.includes(id));
  const from = own.length > 0 && Math.random() < 0.5 ? own : all;
  return from[Math.floor(Math.random() * from.length)]!;
}

/**
 * 파밍 지점 하나의 물건 n개: 살해도구 25%(근접 60·독 25·원거리 10·폭발 5) / 살인 보조도구 20% / 추리도구 55%.
 * 지점에 원래 어울리는 물건(주방이면 식칼)이 있으면 같은 분류 안에서 그것을 먼저 고른다.
 */
export function rollFarmItems(themed: readonly ItemId[], count: number): ItemId[] {
  const items: ItemId[] = [];
  for (let i = 0; i < count; i += 1) {
    const roll = Math.random();
    if (roll < FARM_WEAPON_RATE) items.push(pickWeapon(rollWeaponClass(), themed, false));
    else if (roll < FARM_WEAPON_RATE + FARM_SUPPORT_RATE) items.push(pickFrom(FARM_SUPPORT_ITEMS, themed));
    else items.push(pickFrom(FARM_DEDUCTION_TOOLS, themed));
  }
  return items;
}
