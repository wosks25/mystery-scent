import type { Gender, NpcView, PlayerView } from "@mystery/shared";
import { LOOKS } from "./peopleLooks";

/** 외모 = 사람 시트(people_base)의 몇 번째 사람인지. cloth 면 옷(people_cloth)을 플레이어 색으로 물들인다. */
export interface LookRef {
  index: number;
  cloth: boolean;
}

const indexOf = (key: string) => Math.max(0, LOOKS.findIndex((look) => look.key === key));

function playerPool(gender: "MALE" | "FEMALE", band: number): number[] {
  const all = LOOKS.map((look, index) => ({ look, index })).filter((it) => it.look.gender === gender && it.look.band !== null);
  const inBand = all.filter((it) => band < 0 || it.look.band === band);
  return (inBand.length ? inBand : all).map((it) => it.index);
}

/**
 * 플레이어 외모: 성별·나이대(ageBand)에 맞는 캐릭터 중에서, 같은 성별·나이대끼리 접속 순서(sessionId 정렬)로 나눠 준다.
 * 모든 화면에서 같은 계산을 하므로 서버에 외모를 저장하지 않아도 똑같이 보인다. 로비(성별 없음)에서는 남자 외모.
 */
export function playerLook(players: PlayerView[], sessionId: string, gender: Gender | "", band = -1): LookRef {
  const g = gender === "FEMALE" ? "FEMALE" : "MALE";
  const groupOf = (p: PlayerView) => `${p.gender === "FEMALE" ? "FEMALE" : "MALE"}:${p.ageBand ?? -1}`;
  const mine = `${g}:${band}`;
  const same = players.filter((p) => groupOf(p) === mine).map((p) => p.sessionId).sort();
  const rank = Math.max(0, same.indexOf(sessionId));
  const pool = playerPool(g, band);
  return { index: pool[rank % pool.length]!, cloth: true };
}

/** NPC 외모: 이름(역할)으로 복장을 고른다. [규칙, 남자 후보, 여자 후보] */
const RULES: Array<[RegExp, string[], string[]]> = [
  [/간호|양호/, ["doctor_f"], ["nurse_f"]],
  [/의사/, ["doctor_f"], ["doctor_f"]],
  [/경비|순찰|경찰/, ["police_m"], ["police_m"]],
  [/요리|주방장|셰프/, ["chef_m"], ["apron_f"]],
  [/매점|식당|아주머니|바리스타|카페|커피|웨이터|종업원/, ["barista_m"], ["apron_f"]],
  [/청소|관리원|미화/, ["worker_cap_m"], ["janitor_f"]],
  [/체육/, ["m_red_hoodie", "m_hoodie"], ["f_jacket_teal"]],
  [/음악/, ["m_middle_teal"], ["f_coat", "f_blazer"]],
  [/교장|관리실 소장|소장|원장/, ["m_elder2", "m_elder"], ["f_elder", "f_vest_beige"]],
  [/선생님|교사|학생부장|부장|사서/, ["m_middle_teal", "m_brown_jacket", "m_middle_black"], ["f_glasses_vest", "f_blazer"]],
  [/학생|반장|지각생|자습생|도서부|동아리/, ["m_hoodie", "m_jacket_blue", "m_red_hoodie", "m_cap"], ["f_sweater", "f_bun_dress", "f_yellow_sweater", "f_pink"]],
  [/선원|선장|항해|낚시|어부/, ["worker_cap_m"], ["janitor_f"]],
  [/매니저|사장|비서|직원|관리인|당직|사무/, ["m_trench", "m_middle_black", "m_brown_jacket"], ["f_blazer", "f_coat", "f_purple"]],
  [/할아버지|노인|할머니|어르신/, ["m_elder", "m_elder2", "m_teal_gray"], ["f_elder", "f_vest_beige"]],
];
const GUESTS_M = ["m_jacket_black", "m_jacket_blue", "m_middle_black", "m_middle_teal", "m_trench", "m_denim", "m_green_jacket", "m_brown_jacket", "m_teal_gray", "m_cap"];
const GUESTS_F = ["f_jacket_teal", "f_coat", "f_bun_dress", "f_sweater", "f_glasses_vest", "f_purple", "f_pink", "f_blazer", "f_vest_beige"];

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/** NPC 는 원래 옷 색 그대로 (물들이지 않음) */
export function npcLook(npc: Pick<NpcView, "name" | "gender">): LookRef {
  const female = npc.gender === "FEMALE";
  const pick = (keys: string[]) => ({ index: indexOf(keys[hash(npc.name) % keys.length]!), cloth: false });
  for (const [re, male, fem] of RULES) {
    if (re.test(npc.name)) return pick(female ? fem : male);
  }
  return pick(female ? GUESTS_F : GUESTS_M);
}
