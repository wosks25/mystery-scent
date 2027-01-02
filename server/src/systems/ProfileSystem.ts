import { DISABLED_JOBS, FEMALE_NAMES, JOBS, JOB_IDS, MALE_NAMES, type Gender, type JobId, type Profile } from "@mystery/shared";

export interface AssignedProfile extends Profile {
  sessionId: string;
  isKiller: boolean;
}

function shuffle<T>(list: readonly T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickName(gender: Gender, used: Set<string>): string {
  const pool = gender === "MALE" ? MALE_NAMES : FEMALE_NAMES;
  const available = pool.filter((name) => !used.has(name));
  const name = (available[0] ? shuffle(available)[0] : undefined) ?? pool[0];
  used.add(name);
  return name;
}

function rollAge(range: readonly [number, number]): number {
  const [min, max] = range;
  return min + Math.floor(Math.random() * (max - min + 1));
}

/** 직업이 모자랄 때(10인 판 등) 겹쳐도 되는 평범한 직업. 경찰·의사·군인 같은 특수 직업은 겹치지 않는다. */
const COMMON_JOBS: JobId[] = (["OFFICE_WORKER", "STUDENT", "REPORTER", "HOUSEWIFE"] as JobId[]).filter((id) => !DISABLED_JOBS.includes(id));

/** 판마다 반드시 들어가는 중요 직업 (사람 수가 모자라면 앞에서부터) */
const REQUIRED_JOBS: JobId[] = ["DOCTOR", "POLICE"];
/** 최근 살인마였던 사람이 다시 살인마가 될 확률 (그런 사람이 아닌 후보가 있을 때) */
export const REPEAT_KILLER_CHANCE = 0.01;

/**
 * 살인마 자리 고르기: 최근 3판 안에 살인마였던 사람은 합쳐서 1% 확률로만 다시 뽑힌다.
 * 모두가 최근 살인마였다면 그냥 고르게 뽑는다.
 */
export function pickKillerIndex(sessionIds: string[], wasRecentKiller: (sessionId: string) => boolean, rng: () => number = Math.random): number {
  const recent = sessionIds.map((id, i) => (wasRecentKiller(id) ? i : -1)).filter((i) => i >= 0);
  const fresh = sessionIds.map((id, i) => (wasRecentKiller(id) ? -1 : i)).filter((i) => i >= 0);
  const from = fresh.length === 0 ? recent : recent.length > 0 && rng() < REPEAT_KILLER_CHANCE ? recent : fresh;
  return from[Math.floor(rng() * from.length)]!;
}

/** 직업은 가능한 한 중복 없이(의사·경찰은 반드시 포함) 배정하고, 살인마 1명은 profile과 별도 플래그로만 정한다. */
export function assignProfiles(
  sessionIds: string[],
  wasRecentKiller: (sessionId: string) => boolean = () => false,
  options: { noSoldier?: boolean } = {},
): AssignedProfile[] {
  const required = REQUIRED_JOBS.slice(0, sessionIds.length);
  // 플레이어 살인 금지 방에서는 군인(살인 면역)이 의미가 없어 나오지 않는다
  const rest = shuffle(JOB_IDS.filter((id) => !required.includes(id as JobId) && !DISABLED_JOBS.includes(id) && !(options.noSoldier && id === "SOLDIER"))) as JobId[];
  const jobs: JobId[] = [...required, ...rest].slice(0, sessionIds.length);
  while (jobs.length < sessionIds.length) jobs.push(...shuffle(COMMON_JOBS));
  jobs.length = sessionIds.length;
  // 의사·경찰이 늘 첫 두 사람에게 가지 않게 섞는다
  const order = shuffle(jobs);
  jobs.splice(0, jobs.length, ...order);
  const killerAt = pickKillerIndex(sessionIds, wasRecentKiller);
  const usedNames = new Set<string>();

  return sessionIds.map((sessionId, index) => {
    const job = jobs[index] as JobId;
    const def = JOBS[job];
    const gender: Gender = def.genders.length === 1
      ? def.genders[0]
      : (Math.random() < 0.5 ? "MALE" : "FEMALE");
    return {
      sessionId,
      characterName: pickName(gender, usedNames),
      age: rollAge(def.ageRange),
      gender,
      job,
      isKiller: index === killerAt,
    };
  });
}
