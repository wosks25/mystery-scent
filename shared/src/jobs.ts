import type { JobDef, JobId } from "./types";

export const JOBS: Record<JobId, JobDef> = {
  DOCTOR: {
    id: "DOCTOR",
    name: "의사",
    genders: ["MALE", "FEMALE"],
    ageRange: [30, 52],
    passive: "시체상태·독판별·루미놀 사용. 독판별은 의사 전용",
    color: "#10b981",
  },
  POLICE: {
    id: "POLICE",
    name: "경찰",
    genders: ["MALE", "FEMALE"],
    ageRange: [26, 48],
    passive: "협조요청(수락 시 성별 무관 몸수색), 기관총·소총 기본 저격, 주변에 있으면 살인마의 넘기기·훔치기 차단. 시체상태·돋보기 사용 가능",
    color: "#38bdf8",
  },
  MED_STUDENT: {
    id: "MED_STUDENT",
    name: "의대생",
    genders: ["MALE", "FEMALE"],
    ageRange: [20, 26],
    passive: "시체상태·돋보기 사용. 시체상태로 사망 시점을 방금 전/조금 전/오래전으로 짐작",
    color: "#2dd4bf",
  },
  DETECTIVE: {
    id: "DETECTIVE",
    name: "탐정",
    genders: ["MALE", "FEMALE"],
    ageRange: [27, 45],
    passive: "돋보기로 현장 흔적 조사 + 범행 경과 시간(방금 전/1분 전쯤/오래전). T 몸상태 확인 쿨타임 7초",
    color: "#f59e0b",
  },
  REPORTER: {
    id: "REPORTER",
    name: "기자",
    genders: ["MALE", "FEMALE"],
    ageRange: [25, 40],
    passive: "Q: 긴급 속보(가장 최근 시체가 있는 층을 모두에게 알림, 판당 1번). 순찰 NPC에게서 최근 5분·5명까지 들음. 총성·폭발·비명 층수 정확 표기, 플레이어 감시 재사용 30초",
    color: "#a78bfa",
  },
  OFFICE_WORKER: {
    id: "OFFICE_WORKER",
    name: "회사원",
    genders: ["MALE", "FEMALE"],
    ageRange: [26, 44],
    passive: "아이템 파밍 속도 20% 증가, 인벤토리 7칸",
    color: "#60a5fa",
  },
  HOUSEWIFE: {
    id: "HOUSEWIFE",
    name: "주부",
    genders: ["FEMALE"],
    ageRange: [32, 54],
    passive: "세탁기 사용 이력을 확인",
    color: "#f472b6",
  },
  STUDENT: {
    id: "STUDENT",
    name: "학생",
    genders: ["MALE", "FEMALE"],
    ageRange: [16, 22],
    passive: "기본 이동 속도 5% 빠름. Q: 전력 질주(3초간 +25%, 쿨타임 45초, 쓰는 동안 발소리가 크게 들림)",
    color: "#facc15",
  },
  SOLDIER: {
    id: "SOLDIER",
    name: "군인",
    genders: ["MALE"],
    ageRange: [21, 35],
    passive: "기관총·소총 기본 저격 가능. 근접·가까운 총격 살해 면역(독·저격·폭탄·드라이아이스로는 사망). 플레이어 살인 금지 방에서는 나오지 않음",
    color: "#84cc16",
  },
  FORENSIC: {
    id: "FORENSIC",
    name: "감식반",
    genders: ["MALE", "FEMALE"],
    ageRange: [27, 50],
    passive: "돋보기·시체상태·루미놀 사용. 피·흙·젖은 발자국을 남들보다 오래(90초) 봄",
    color: "#e879f9",
  },
  MECHANIC: {
    id: "MECHANIC",
    name: "정비공",
    genders: ["MALE", "FEMALE"],
    ageRange: [22, 55],
    passive: "Q: 어디서든 배전반 퓨즈를 원격으로 내리거나 올림 (쿨타임 6분)",
    color: "#fb923c",
  },
};

export const MALE_NAMES = ["김도윤", "박준서", "이민재", "정현우", "최시우", "강태오", "윤지호", "서준혁", "오건우", "한도현"] as const;
export const FEMALE_NAMES = ["이서연", "최하은", "한소희", "김지유", "박수빈", "정채원", "윤서아", "임다인", "송예린", "문가은"] as const;

export function jobName(job: JobId | ""): string {
  if (!job) return "-";
  return JOBS[job].name;
}

/** 지금 판에 배정하지 않는 직업 (데이터는 남겨 둬 다시 켤 수 있다). 2027-01-02 사용자 요청으로 주부 제외 */
export const DISABLED_JOBS: readonly JobId[] = ["HOUSEWIFE"];
