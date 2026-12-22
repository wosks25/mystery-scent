import type { ItemId } from "./items";

/**
 * 흔적 종류 표 (원작 추리게임 시리즈 공통).
 * body: 시체상태로 본 시체의 상태 · scene: 돋보기로 찾은 현장 흔적.
 * 독살·질식은 둘 다 "이상 없음" — 독판별만 독의 종류를 알려준다.
 * 증거인멸봉투를 쓰면 둘 다 "이상 없음"으로 바뀐다.
 */
export interface TraceDef {
  body: string;
  scene: string;
}

export const NO_TRACE: TraceDef = { body: "이상 없음", scene: "이상 없음" };

const GUN: TraceDef = { body: "총알이 박혀 있다", scene: "탄피" };
const BLUNT: TraceDef = { body: "멍이 들어 있다", scene: "흐트러진 자국" };
const STAB: TraceDef = { body: "찔린 상처", scene: "작은 칼집" };
const BLAST: TraceDef = { body: "그을려 있다", scene: "그을음" };

export const TRACES: Partial<Record<ItemId, TraceDef>> = {
  pistol: GUN,
  machine_gun: GUN,
  rifle: GUN,
  shotgun: GUN,
  crossbow: { body: "화살이 박혀 있다", scene: "화살깃" },
  baseball_bat: BLUNT,
  pipe: BLUNT,
  rope: { body: "목이 부어 있다", scene: "흐트러진 자국" },
  necktie: { body: "목이 부어 있다", scene: "넥타이 조각" },
  knife: STAB,
  dagger: STAB,
  time_bomb: BLAST,
  remote_bomb: BLAST,
};

/** 흉기 → 흔적. 독·드라이아이스·모르는 흉기는 "이상 없음". */
export function traceOf(weaponId: string | undefined, wiped = false): TraceDef {
  if (!weaponId || wiped) return NO_TRACE;
  return TRACES[weaponId as ItemId] ?? NO_TRACE;
}
