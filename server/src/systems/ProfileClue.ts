import {
  AGE_CLUES,
  CLUE_WEAPON_ALIAS,
  COLOR_CLUES,
  COLOR_GROUP_OF,
  GENDER_CLUES,
  JOB_CLUES,
  JOB_GROUP,
  PROFILE_CLUE_CHANCE,
  ageGroupOf,
} from "@mystery/shared";
import type { PlayerState } from "../schema/GameState";

/**
 * 근접 살인 순간 범인의 프로필 속성 1가지를 흔적 문구로 만든다 (확률 PROFILE_CLUE_CHANCE).
 * 총기·독·폭발 등 문구가 없는 무기, 범인을 모르는 경우, 확률에서 빠진 경우는 undefined.
 * 시체 단서에 저장해 두고 돋보기로 보면 누구에게나 같은 문구가 나온다. 증거인멸봉투로 지워진다.
 */
export function makeProfileClue(weaponId: string, killer: PlayerState | undefined, rng: () => number = Math.random): string | undefined {
  const alias = CLUE_WEAPON_ALIAS[weaponId];
  if (!alias || !killer || !killer.profileReady) return undefined;
  if (rng() >= PROFILE_CLUE_CHANCE) return undefined;
  const w = alias.base;
  const options: string[] = [];
  if (killer.gender === "MALE" || killer.gender === "FEMALE") options.push(GENDER_CLUES[w][killer.gender]);
  if (killer.ageBand >= 0) options.push(AGE_CLUES[w][ageGroupOf(killer.ageBand)]);
  const group = JOB_GROUP[killer.job];
  if (group) options.push(JOB_CLUES[w][group]);
  const color = COLOR_GROUP_OF[killer.color.toLowerCase()];
  if (color) options.push(COLOR_CLUES[w].replace("{색상계열}", color));
  if (options.length === 0) return undefined;
  let text = options[Math.floor(rng() * options.length)];
  if (alias.swap) text = text.split(alias.swap[0]).join(alias.swap[1]);
  return text;
}
