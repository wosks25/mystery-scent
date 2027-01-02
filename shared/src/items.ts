import type { FloorId } from "./types";
import { findFurniture, furnitureFront } from "./furniture";
import { HYANGSU_BINS, HYANGSU_FARM } from "./maps/hyangsu";
import { SAJOE_BINS, SAJOE_FARM } from "./maps/sajoe";

export const BLOOD_PUDDLE_RADIUS = 48;
export const INVESTIGATE_RADIUS = 72;
export const MELEE_RANGE = 82;
export const RANGED_RANGE = 340;
/** 저격 무기(석궁·기관총·소총)의 확정 명중 거리. 이보다 멀면 저격 확률 판정 */
export const CLOSE_SHOT_RANGE = 180;
export const SNIPE_RANGE = 600;
export const SNIPE_CHANCE_CORRIDOR = 0.5;
export const SNIPE_CHANCE_OUTDOOR = 1 / 3;
/**
 * 총기 명중률 = 직업·성별 기본 명중률 × 거리 보정.
 * 기본: 군인 저격·일반 90% / 경찰 저격 80%·일반 90% / 그 밖의 남성 일반 90%·저격 50% / 그 밖의 여성 일반 70%·저격 30%.
 * 거리 보정: 사거리 끝(일반 340px, 저격 600px)에 가까울수록 최대 30%까지 깎인다.
 */
export const GUN_DISTANCE_PENALTY = 0.3;
export function gunBaseChance(job: string, female: boolean, sniping: boolean): number {
  if (job === "SOLDIER") return 0.9;
  if (job === "POLICE") return sniping ? 0.8 : 0.9;
  if (female) return sniping ? 0.3 : 0.7;
  return sniping ? 0.5 : 0.9;
}
export function gunHitChance(distance: number, job: string, female: boolean, sniping: boolean): number {
  const range = sniping ? SNIPE_RANGE : RANGED_RANGE;
  const falloff = 1 - GUN_DISTANCE_PENALTY * Math.min(1, Math.max(0, distance) / range);
  return gunBaseChance(job, female, sniping) * falloff;
}
/** 저격 실패 시 강제 알리바이 타이머 (그동안 살해 불가) */
export const ALIBI_TIMER_MS = 120_000;
export const BLAST_RADIUS = 170;
export const FARM_BASE_MS = 1600;
/** 살인마가 살해(독 주입·폭탄 포함)한 뒤 다음 살해까지 대기 시간 */
export const KILL_COOLDOWN_MS = 60_000;
export const OFFICE_WORKER_FARM_FACTOR = 0.8;
/** 살인 후 은신 선택 가능 시간 / 은신 지속 시간 */
export const STEALTH_OFFER_MS = 10_000;
export const STEALTH_MS = 30_000;
/** 넘기기·훔치기 밀착 거리, 경찰 감지 반경 */
export const CONTACT_RANGE = 56;
/** 후추스프레이: 사거리, 멈추는 시간 (살인마가 뿌리면 짧다) */
export const PEPPER_RANGE = 160;
export const PEPPER_MS = 2500;
export const PEPPER_KILLER_MS = 500;
/** 정비공 원격 퓨즈(Q) 쿨타임 */
export const MECHANIC_FUSE_COOLDOWN_MS = 6 * 60_000;
/** 학생 전력 질주(Q): 지속, 속도 배율, 쿨타임 */
export const SPRINT_MS = 3_000;
export const SPRINT_SPEED_MULT = 1.25;
/** 달리기(Shift·휴대폰 [달리기]): 이동 +15%, 스태미너를 쓴다. 다 쓰면 다시 가득 찰 때까지 못 달리고 땀에 젖는다 */
export const RUN_SPEED_MULT = 1.15;
export const STAMINA_MAX = 100;
/** 달리는 동안 초당 감소 (100 → 0 까지 약 6초) */
export const STAMINA_DRAIN_PER_SEC = 16;
/** 안 달릴 때 초당 회복 (0 → 100 까지 10초) */
export const STAMINA_REGEN_PER_SEC = 10;
export const SPRINT_COOLDOWN_MS = 45_000;
export const POLICE_BLOCK_RADIUS = 320;
/** 훔치기·넘기기가 함께 쓰는 대기시간 */
export const STEAL_COOLDOWN_MS = 120_000;
/** 옷 젖음: 실내 기준 건조 시간, 야외는 4배 빠르게 마름 */
export const WET_DRY_MS = 80_000;
export const OUTDOOR_DRY_FACTOR = 4;
export const START_ITEM_COUNT = 5;
export const SURVEILLANCE_COOLDOWN_MS = 60_000;
export const REPORTER_SURVEILLANCE_COOLDOWN_MS = 30_000;
export const BRACELET_MS = 120_000;
export const BRACELET_INTERVAL_MS = 10_000;

export type ItemCategory = "MURDER_WEAPON" | "MURDER_SUPPORT" | "DEDUCTION_TOOL" | "EVIDENCE";
export type WeaponFamily = "FIREARM" | "BLADE" | "STRANGLE" | "POISON" | "EXPLOSIVE";

export type ItemId =
  | "pistol"
  | "machine_gun"
  | "rifle"
  | "shotgun"
  | "crossbow"
  | "knife"
  | "dagger"
  | "baseball_bat"
  | "pipe"
  | "rope"
  | "necktie"
  | "strychnine"
  | "cyanide"
  | "ttx"
  | "time_bomb"
  | "remote_bomb"
  | "dry_ice"
  | "raincoat"
  | "bloody_raincoat"
  | "silencer"
  | "laser_sight"
  | "evidence_bag"
  | "magnifier"
  | "corpse_state"
  | "luminol"
  | "poison_test"
  | "frisk"
  | "e_bracelet"
  | "surveillance"
  | "flashlight"
  | "button"
  | "empty_vial"
  | "ice"
  | "fist"
  | "hammer"
  | "wrench"
  | "choke"
  | "katana"
  | "chainsaw"
  | "jackknife"
  | "fishing_line"
  | "wire"
  | "gas_blast"
  | "grenade"
  | "acetylcholine"
  | "revolver"
  | "camera"
  | "coagulant"
  | "tape"
  | "pepper_spray";

export interface ItemDef {
  id: ItemId;
  name: string;
  category: ItemCategory;
  uses: number | null;
  family?: WeaponFamily;
  causesBleeding?: boolean;
  delaySec?: number;
  range?: number;
  sound?: "GUNSHOT" | "EXPLOSION" | "SCREAM" | "SILENT";
  equippable?: boolean;
  /** 둔기: 살해 시 단추 부산물 */
  blunt?: boolean;
  /** 저격 가능 무기 종류 */
  snipe?: "CROSSBOW" | "RIFLE";
  /** 사용 가능 직업 안내 (F8) */
  who?: string;
  desc: string;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  pistol: { id: "pistol", name: "권총", category: "MURDER_WEAPON", family: "FIREARM", uses: 3, causesBleeding: true, range: RANGED_RANGE, sound: "GUNSHOT", desc: "원거리 즉시 살해(3~5회). 총성·피웅덩이. 다 쓰면 시체 옆에 총이 버려집니다." },
  machine_gun: { id: "machine_gun", name: "기관총", category: "MURDER_WEAPON", family: "FIREARM", uses: 3, causesBleeding: true, range: SNIPE_RANGE, sound: "GUNSHOT", snipe: "RIFLE", desc: "원거리 살해(3회). 군인·경찰 또는 레이저사이트 소지 시 장거리 저격 가능." },
  rifle: { id: "rifle", name: "소총", category: "MURDER_WEAPON", family: "FIREARM", uses: 2, causesBleeding: true, range: SNIPE_RANGE, sound: "GUNSHOT", snipe: "RIFLE", desc: "원거리 살해(2회). 군인·경찰 또는 레이저사이트 소지 시 장거리 저격 가능." },
  shotgun: { id: "shotgun", name: "산탄총", category: "MURDER_WEAPON", family: "FIREARM", uses: 2, causesBleeding: true, range: RANGED_RANGE, sound: "EXPLOSION", desc: "원거리 살해(2회). 폭발음과 비슷한 큰 소리가 납니다." },
  crossbow: { id: "crossbow", name: "석궁", category: "MURDER_WEAPON", family: "FIREARM", uses: 1, causesBleeding: true, range: SNIPE_RANGE, sound: "SILENT", snipe: "CROSSBOW", desc: "무음 원거리 살해(1회). 남성은 장거리 저격 가능." },
  knife: { id: "knife", name: "식칼", category: "MURDER_WEAPON", family: "BLADE", uses: null, causesBleeding: true, range: MELEE_RANGE, sound: "SCREAM", desc: "근접 살해. 비명·피웅덩이·살인마 혈흔." },
  dagger: { id: "dagger", name: "단도", category: "MURDER_WEAPON", family: "BLADE", uses: null, causesBleeding: true, range: MELEE_RANGE, sound: "SCREAM", desc: "근접 살해. 비명·피웅덩이·살인마 혈흔." },
  baseball_bat: { id: "baseball_bat", name: "야구방망이", category: "MURDER_WEAPON", family: "BLADE", blunt: true, uses: null, causesBleeding: true, range: MELEE_RANGE, sound: "SCREAM", desc: "둔기 근접 살해. 비명·피웅덩이·혈흔, 가방에 단추가 생깁니다." },
  pipe: { id: "pipe", name: "파이프", category: "MURDER_WEAPON", family: "BLADE", blunt: true, uses: null, causesBleeding: true, range: MELEE_RANGE, sound: "SCREAM", desc: "둔기 근접 살해. 비명·피웅덩이·혈흔, 가방에 단추가 생깁니다." },
  rope: { id: "rope", name: "밧줄", category: "MURDER_WEAPON", family: "STRANGLE", uses: null, causesBleeding: false, range: MELEE_RANGE, sound: "SILENT", desc: "무혈 근접 교살(무제한). 가방에 단추가 생깁니다." },
  necktie: { id: "necktie", name: "넥타이", category: "MURDER_WEAPON", family: "STRANGLE", uses: 1, causesBleeding: false, range: MELEE_RANGE, sound: "SILENT", desc: "1회용 무혈 근접 교살. 가방에 단추가 생깁니다." },
  strychnine: { id: "strychnine", name: "스트리크닌", category: "MURDER_WEAPON", family: "POISON", uses: 2, causesBleeding: false, delaySec: 25, range: MELEE_RANGE, sound: "SILENT", desc: "근접 주입 25초 뒤 사망(2회). 다 쓰면 가방에 약병이 남습니다." },
  cyanide: { id: "cyanide", name: "청산가리", category: "MURDER_WEAPON", family: "POISON", uses: 2, causesBleeding: false, delaySec: 25, range: MELEE_RANGE, sound: "SILENT", desc: "근접 주입 25초 뒤 사망(2회). 다 쓰면 가방에 약병이 남습니다." },
  ttx: { id: "ttx", name: "테트로도톡신", category: "MURDER_WEAPON", family: "POISON", uses: 1, causesBleeding: false, delaySec: 5, range: MELEE_RANGE, sound: "SILENT", desc: "근접 주입 5초 뒤 사망(1회). 다 쓰면 가방에 약병이 남습니다." },
  time_bomb: { id: "time_bomb", name: "시한폭탄", category: "MURDER_WEAPON", family: "EXPLOSIVE", uses: 1, causesBleeding: true, delaySec: 20, sound: "EXPLOSION", desc: "방 안에만 설치 가능. 20초 뒤 방 전체가 폭발하고 방이 검게 그을립니다(표식 있음)." },
  remote_bomb: { id: "remote_bomb", name: "원격폭탄", category: "MURDER_WEAPON", family: "EXPLOSIVE", uses: 1, causesBleeding: true, sound: "EXPLOSION", desc: "방 안에만 설치 가능. 다시 사용하면 방 전체가 폭발하고 방이 검게 그을립니다." },
  dry_ice: { id: "dry_ice", name: "드라이아이스", category: "MURDER_WEAPON", family: "EXPLOSIVE", uses: 1, causesBleeding: false, delaySec: 10, sound: "SILENT", desc: "방 안에만 설치 가능. 10초 뒤 방 안 사람을 무음으로 질식시킵니다. 표식·그을림 없음." },
  raincoat: { id: "raincoat", name: "비옷", category: "MURDER_SUPPORT", uses: 1, equippable: true, desc: "착용 중 혈흔 오염을 1회 막고 피묻은 비옷으로 바뀝니다." },
  bloody_raincoat: { id: "bloody_raincoat", name: "피묻은 비옷", category: "EVIDENCE", uses: 1, equippable: false, desc: "착용·세탁 불가 증거품. 몸수색에 노출됩니다." },
  silencer: { id: "silencer", name: "소음기", category: "MURDER_SUPPORT", uses: null, desc: "소지형 패시브: 가방에 있으면 총기 살해 시 총성이 나지 않습니다." },
  laser_sight: { id: "laser_sight", name: "레이저사이트", category: "MURDER_SUPPORT", uses: null, desc: "소지형 패시브: 직업과 무관하게 기관총·소총 장거리 저격 가능." },
  evidence_bag: { id: "evidence_bag", name: "증거인멸봉투", category: "MURDER_SUPPORT", uses: 1, desc: "시체의 돋보기·시체상태 단서를 지웁니다. 피웅덩이는 지우지 못합니다." },
  pepper_spray: { id: "pepper_spray", name: "후추스프레이", category: "DEDUCTION_TOOL", uses: 3, who: "전원", desc: "고른 플레이어(안 고르면 160px 안 시야에서 가장 가까운 플레이어)를 2.5초 멈춰 세웁니다(3회). 살인마가 뿌리면 0.5초만 멈춥니다." },
  magnifier: { id: "magnifier", name: "돋보기", category: "DEDUCTION_TOOL", uses: null, who: "경찰·탐정·의대생·감식반", desc: "시체가 놓인 현장을 살펴 흉기가 남긴 흔적을 찾습니다." },
  corpse_state: { id: "corpse_state", name: "시체상태", category: "DEDUCTION_TOOL", uses: null, who: "의사·의대생·경찰·감식반", desc: "시체의 직접 사인을 판독합니다." },
  luminol: { id: "luminol", name: "루미놀 반응검사", category: "DEDUCTION_TOOL", uses: 2, who: "의사·감식반", desc: "세탁한 혈흔까지 검출합니다(2회, 맵에 1개)." },
  poison_test: { id: "poison_test", name: "독판별", category: "DEDUCTION_TOOL", uses: 4, who: "의사", desc: "독살 시체의 독 종류를 검출합니다(4회)." },
  frisk: { id: "frisk", name: "몸수색", category: "DEDUCTION_TOOL", uses: 1, who: "전원 (성별 규칙·경찰 협조요청)", desc: "살해도구와 증거품(피묻은 비옷·약병·단추)을 8초간 열람합니다." },
  e_bracelet: { id: "e_bracelet", name: "전자팔찌", category: "DEDUCTION_TOOL", uses: 1, who: "탐정 등 전원", desc: "대상에게 채우면 2분간 10초마다 위치가 수첩에 기록됩니다." },
  surveillance: { id: "surveillance", name: "플레이어 감시", category: "DEDUCTION_TOOL", uses: 2, desc: "5초간 생존자(은신 포함) 위치를 익명으로 핑합니다. 재사용 60초(기자 30초)." },
  flashlight: { id: "flashlight", name: "손전등", category: "DEDUCTION_TOOL", uses: 2, desc: "정전 중 10초간 개인 시야를 복구합니다." },
  button: { id: "button", name: "단추", category: "EVIDENCE", uses: null, desc: "둔기·교살 살해 때 떨어진 단추. 몸수색에 노출되는 증거품." },
  empty_vial: { id: "empty_vial", name: "약병", category: "EVIDENCE", uses: null, desc: "다 쓴 독극물 병. 몸수색에 노출되는 증거품." },
  ice: { id: "ice", name: "얼음", category: "MURDER_SUPPORT", uses: 1, desc: "살인마만 사용. 배전반(퓨즈)에 올려두면 40초 뒤 녹아 정전됩니다. 그 전에 누구든 배전반에서 치울 수 있습니다." },
  fist: { id: "fist", name: "주먹", category: "MURDER_WEAPON", family: "BLADE", blunt: true, uses: null, causesBleeding: true, range: MELEE_RANGE, sound: "SCREAM", desc: "맨손 둔기 근접 살해(무제한). 비명·피웅덩이·혈흔, 단추 부산물. ※ 아직 게임 안에서 얻을 수 없음." },
  hammer: { id: "hammer", name: "망치", category: "MURDER_WEAPON", family: "BLADE", blunt: true, uses: null, causesBleeding: true, range: MELEE_RANGE, sound: "SCREAM", desc: "둔기 근접 살해(무제한). 비명·피웅덩이·혈흔, 단추 부산물. ※ 아직 게임 안에서 얻을 수 없음." },
  wrench: { id: "wrench", name: "스패너", category: "MURDER_WEAPON", family: "BLADE", blunt: true, uses: null, causesBleeding: true, range: MELEE_RANGE, sound: "SCREAM", desc: "둔기 근접 살해(무제한). 비명·피웅덩이·혈흔, 단추 부산물. ※ 아직 게임 안에서 얻을 수 없음." },
  choke: { id: "choke", name: "손으로 목조르기", category: "MURDER_WEAPON", family: "STRANGLE", uses: null, causesBleeding: false, range: MELEE_RANGE, sound: "SILENT", desc: "무음·무혈 맨손 교살(무제한). 가방에 단추가 생깁니다. ※ 아직 게임 안에서 얻을 수 없음." },
  katana: { id: "katana", name: "일본도", category: "MURDER_WEAPON", family: "BLADE", uses: null, causesBleeding: true, range: MELEE_RANGE, sound: "SCREAM", desc: "긴 날 근접 살해(무제한). 비명·피웅덩이·살인마 혈흔, 베인 상처. ※ 아직 게임 안에서 얻을 수 없음." },
  chainsaw: { id: "chainsaw", name: "전기톱", category: "MURDER_WEAPON", family: "BLADE", uses: null, causesBleeding: true, range: MELEE_RANGE, sound: "SCREAM", desc: "근접 살해(무제한). 비명·피웅덩이·살인마 혈흔, 부서진 톱니가 남습니다. ※ 아직 게임 안에서 얻을 수 없음." },
  jackknife: { id: "jackknife", name: "잭나이프", category: "MURDER_WEAPON", family: "BLADE", uses: null, causesBleeding: true, range: MELEE_RANGE, sound: "SCREAM", desc: "근접 살해(무제한). 비명·피웅덩이·살인마 혈흔, 찔린 상처. ※ 아직 게임 안에서 얻을 수 없음." },
  fishing_line: { id: "fishing_line", name: "낚싯줄", category: "MURDER_WEAPON", family: "STRANGLE", uses: 2, causesBleeding: true, range: MELEE_RANGE, sound: "SILENT", desc: "무음 근접 교살(2회). 목이 절단되어 피웅덩이가 생깁니다. ※ 아직 게임 안에서 얻을 수 없음." },
  wire: { id: "wire", name: "속옷와이어", category: "MURDER_WEAPON", family: "STRANGLE", uses: 1, causesBleeding: true, range: MELEE_RANGE, sound: "SILENT", desc: "무음 근접 교살(1회). 목이 절단되어 피웅덩이가 생깁니다. ※ 아직 게임 안에서 얻을 수 없음." },
  gas_blast: { id: "gas_blast", name: "가스폭파", category: "MURDER_WEAPON", family: "EXPLOSIVE", uses: 1, causesBleeding: true, delaySec: 20, sound: "EXPLOSION", desc: "방 안에만 설치 가능. 20초 뒤 방 전체가 폭발해 안의 사람이 죽습니다. ※ 아직 게임 안에서 얻을 수 없음." },
  grenade: { id: "grenade", name: "수류탄", category: "MURDER_WEAPON", family: "EXPLOSIVE", uses: 2, causesBleeding: true, delaySec: 5, sound: "EXPLOSION", desc: "방 안에만 설치 가능. 5초 뒤 방 전체가 폭발합니다(2회). ※ 아직 게임 안에서 얻을 수 없음." },
  acetylcholine: { id: "acetylcholine", name: "아세틸콜린", category: "MURDER_WEAPON", family: "POISON", uses: 1, causesBleeding: false, delaySec: 10, range: MELEE_RANGE, sound: "SILENT", desc: "근접 주입 10초 뒤 사망(1회). 다 쓰면 가방에 약병이 남습니다. ※ 아직 게임 안에서 얻을 수 없음." },
  revolver: { id: "revolver", name: "리볼버", category: "MURDER_WEAPON", family: "FIREARM", uses: 6, causesBleeding: true, range: RANGED_RANGE, sound: "GUNSHOT", desc: "원거리 즉시 살해(6회). 총성·피웅덩이. 다 쓰면 시체 옆에 버려집니다. ※ 아직 게임 안에서 얻을 수 없음." },
  camera: { id: "camera", name: "감시카메라", category: "DEDUCTION_TOOL", uses: 1, desc: "지금 있는 자리에 설치합니다(최대 3개). 카메라는 나에게만 보이지만 2초마다 깜빡이는 붉은 점은 누구나 볼 수 있습니다. Z를 누르면 카메라 시야로 실시간으로 봅니다(보는 동안 못 움직임). 카메라 앞에서 E로 회수합니다." },
  coagulant: { id: "coagulant", name: "응고제", category: "DEDUCTION_TOOL", uses: 1, desc: "피가 나는 시체에 쓰면 피웅덩이가 멎어 다가가도 피가 묻지 않습니다. (돋보기·시체상태 단서는 그대로)" },
  tape: { id: "tape", name: "녹음테이프", category: "DEDUCTION_TOOL", uses: 1, desc: "쓰는 즉시 가짜 비명이 같은 층에 울립니다. 알리바이 만들기·시선 돌리기용." },
};

/** 시작 랜덤 도구 풀 (루미놀은 맵에 1개라 제외, 증거품 제외) */
export const START_ITEM_POOL: ItemId[] = [
  "pistol", "machine_gun", "rifle", "shotgun", "crossbow", "knife", "dagger", "baseball_bat", "pipe", "rope", "necktie",
  "strychnine", "cyanide", "time_bomb", "dry_ice",
  "raincoat", "raincoat", "silencer", "laser_sight", "evidence_bag", "ice",
  "magnifier", "magnifier", "corpse_state", "poison_test", "frisk", "frisk",
  "e_bracelet", "surveillance", "flashlight", "flashlight",
  "camera", "coagulant", "tape", "pepper_spray", "pepper_spray",
];

/** 직업별 확정 시작 아이템 (나머지 칸은 랜덤 풀에서 채움) */
export const JOB_START_ITEM: Record<string, ItemId> = {
  SOLDIER: "rifle",
  DOCTOR: "corpse_state",
  POLICE: "frisk",
  DETECTIVE: "magnifier",
  MED_STUDENT: "corpse_state",
  REPORTER: "e_bracelet",
  OFFICE_WORKER: "e_bracelet",
  HOUSEWIFE: "raincoat",
  STUDENT: "flashlight",
  FORENSIC: "magnifier",
  MECHANIC: "flashlight",
};

export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];

/**
 * 살해도구 분류와 뽑기 확률 (시작 랜덤 도구·파밍 공통).
 * 근접 60% · 독 25% · 원거리 10% · 폭발 5%. 얻을 수 없는 무기(주먹·일본도 등)는 넣지 않는다.
 */
export type WeaponClass = "melee" | "poison" | "ranged" | "explosive";
export const WEAPON_CLASS_WEIGHTS: Record<WeaponClass, number> = { melee: 60, poison: 25, ranged: 10, explosive: 5 };
export const WEAPON_CLASS_ITEMS: Record<WeaponClass, ItemId[]> = {
  melee: ["knife", "dagger", "baseball_bat", "pipe", "rope", "necktie"],
  poison: ["cyanide", "strychnine", "ttx", "dry_ice"],
  ranged: ["pistol", "shotgun", "crossbow", "rifle", "machine_gun"],
  explosive: ["time_bomb", "remote_bomb"],
};
/** 기관총·소총은 원작처럼 시작 도구에서만 나온다 (파밍 제외) */
export const START_ONLY_WEAPONS: ItemId[] = ["rifle", "machine_gun"];

export function weaponClassOf(id: ItemId): WeaponClass | null {
  for (const [cls, ids] of Object.entries(WEAPON_CLASS_ITEMS) as [WeaponClass, ItemId[]][]) if (ids.includes(id)) return cls;
  return null;
}

export function rollWeaponClass(rng: () => number = Math.random): WeaponClass {
  const total = Object.values(WEAPON_CLASS_WEIGHTS).reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (const [cls, weight] of Object.entries(WEAPON_CLASS_WEIGHTS) as [WeaponClass, number][]) {
    roll -= weight;
    if (roll < 0) return cls;
  }
  return "melee";
}

/** 파밍: 살해도구 25% · 살인 보조도구 20% · 추리도구 55% */
export const FARM_WEAPON_RATE = 0.25;
export const FARM_SUPPORT_RATE = 0.2;
/** 파밍에서 나오는 살인 보조도구 */
export const FARM_SUPPORT_ITEMS: ItemId[] = ["raincoat", "silencer", "laser_sight", "evidence_bag", "ice"];
/** 파밍에서 나오는 추리도구 (루미놀은 맵에 1개라 따로 처리) */
export const FARM_DEDUCTION_TOOLS: ItemId[] = [
  "magnifier", "corpse_state", "poison_test", "frisk", "e_bracelet", "surveillance", "flashlight", "camera", "coagulant", "tape", "pepper_spray",
];

export function isItemId(value: unknown): value is ItemId {
  return typeof value === "string" && value in ITEMS;
}

export function bagLimit(job: string, profileReady: boolean): number {
  return profileReady && job === "OFFICE_WORKER" ? 7 : 6;
}

export function bagWeightLabel(count: number): "가벼움" | "적당" | "무거움" {
  // 살해도구는 무겁다: 슬롯 수 기준 (F7 무게 등급)
  if (count <= 2) return "가벼움";
  if (count <= 4) return "적당";
  return "무거움";
}

export interface FarmSpotDef {
  id: string;
  floor: FloorId;
  x: number;
  y: number;
  label: string;
  pool: ItemId[];
  /** 붙어 있는 가구 id (furniture.ts) */
  furniture: string;
  /** 살인마만 뒤질 수 있는 지점 (원작: 공구상자·체육창고) */
  killerOnly?: boolean;
}

export interface TrashBinDef {
  id: string;
  floor: FloorId;
  x: number;
  y: number;
  label: string;
}

/** 파밍 지점: 가구(furniture.ts)에 붙어 있고, 위치는 그 가구 바로 앞이다. */
const FARM_SPOT_LIST: Array<Omit<FarmSpotDef, "x" | "y" | "floor">> = [
  { id: "f-out-cafe", furniture: "furn-cafeteria-shelf", label: "식당 주방 선반", pool: ["knife", "raincoat", "magnifier"] },
  { id: "f-out-guard", furniture: "furn-guard-locker", label: "경비실 캐비닛", pool: ["pistol", "flashlight", "frisk", "silencer"] },
  { id: "f-out-coffee", furniture: "furn-coffee-shelf", label: "커피숍 창고 선반", pool: ["cyanide", "raincoat", "frisk", "necktie"] },
  { id: "f-1-101", furniture: "furn-101-dresser", label: "101호 서랍장", pool: ["dagger", "magnifier", "surveillance", "raincoat"] },
  { id: "f-1-103", furniture: "furn-103-wardrobe", label: "103호 옷장", pool: ["rope", "necktie", "frisk", "flashlight"] },
  { id: "f-1-admin", furniture: "furn-admin-cabinet", label: "관리실 보관함", pool: ["shotgun", "silencer", "surveillance", "corpse_state", "camera"] },
  { id: "f-2-201", furniture: "furn-201-table", label: "201호 탁자", pool: ["crossbow", "raincoat", "magnifier", "evidence_bag"] },
  { id: "f-2-204", furniture: "furn-204-nightstand", label: "204호 침대 옆 협탁", pool: ["strychnine", "camera", "frisk"] },
  { id: "f-2-store", furniture: "furn-store-crate", label: "2층 창고 상자", pool: ["pipe", "time_bomb", "remote_bomb", "raincoat"] },
  { id: "f-3-302", furniture: "furn-302-desk", label: "302호 책상", pool: ["pistol", "silencer", "surveillance", "e_bracelet"] },
  { id: "f-3-305", furniture: "furn-305-shelf", label: "305호 선반", pool: ["rope", "raincoat", "magnifier", "flashlight"] },
  { id: "f-3-clinic", furniture: "furn-clinic-med", label: "의무실 약장", pool: ["ttx", "strychnine", "luminol", "poison_test", "corpse_state", "coagulant"] },
  { id: "f-4-402", furniture: "furn-402-safe", label: "402호 금고", pool: ["shotgun", "remote_bomb", "evidence_bag", "frisk"] },
  { id: "f-4-406", furniture: "furn-406-suitcase", label: "406호 짐가방", pool: ["knife", "cyanide", "raincoat"] },
  { id: "f-roof-501", furniture: "furn-501-toolbox", label: "501호 공구함", pool: ["pipe", "time_bomb", "crossbow", "raincoat", "luminol"] },
  ...HYANGSU_FARM,
  ...SAJOE_FARM,
];

export const FARM_SPOTS: FarmSpotDef[] = FARM_SPOT_LIST.map((spot) => {
  const furniture = findFurniture(spot.furniture);
  if (!furniture) throw new Error(`파밍 지점 ${spot.id}: 가구 ${spot.furniture} 가 없습니다.`);
  const front = furnitureFront(furniture);
  return { ...spot, floor: furniture.floor, x: front.x, y: front.y };
});

export const TRASH_BINS: TrashBinDef[] = [
  { id: "bin-out", floor: "OUTDOOR", x: 1500, y: 76, label: "외부 쓰레기통" },
  { id: "bin-f1", floor: "FLOOR_1", x: 1360, y: 524, label: "1층 쓰레기통" },
  { id: "bin-f2", floor: "FLOOR_2", x: 1360, y: 524, label: "2층 쓰레기통" },
  { id: "bin-f3", floor: "FLOOR_3", x: 1360, y: 524, label: "3층 쓰레기통" },
  { id: "bin-f4", floor: "FLOOR_4", x: 1360, y: 524, label: "4층 쓰레기통" },
  { id: "bin-roof", floor: "ROOFTOP", x: 1420, y: 524, label: "옥상 쓰레기통" },
  ...HYANGSU_BINS,
  ...SAJOE_BINS,
];
