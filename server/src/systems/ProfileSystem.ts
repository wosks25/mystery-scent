import { FEMALE_NAMES, JOBS, JOB_IDS, MALE_NAMES, type Gender, type JobId, type Profile } from "@mystery/shared";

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
const COMMON_JOBS: JobId[] = ["OFFICE_WORKER", "STUDENT", "REPORTER", "HOUSEWIFE"];

/** 직업은 가능한 한 중복 없이 배정하고, 살인마 1명은 profile과 별도 플래그로만 정한다. */
export function assignProfiles(sessionIds: string[]): AssignedProfile[] {
  const jobs: JobId[] = shuffle(JOB_IDS).slice(0, sessionIds.length) as JobId[];
  while (jobs.length < sessionIds.length) jobs.push(...shuffle(COMMON_JOBS));
  jobs.length = sessionIds.length;
  const killerAt = Math.floor(Math.random() * sessionIds.length);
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
