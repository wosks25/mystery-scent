import type { JobDef, JobId } from "./types";

export const JOBS: Record<JobId, JobDef> = {
  DOCTOR: {
    id: "DOCTOR",
    name: "의사",
    genders: ["MALE", "FEMALE"],
    ageRange: [30, 52],
    passive: "혈흔·독극물 정밀 판독 (부검 오차 없음)",
    color: "#10b981",
  },
  POLICE: {
    id: "POLICE",
    name: "경찰",
    genders: ["MALE", "FEMALE"],
    ageRange: [26, 48],
    passive: "협조요청(수락 시 성별 무관 몸수색), 기관총·소총 기본 저격, 주변에 있으면 살인마의 넘기기·훔치기 차단. 돋보기 사용 불가",
    color: "#38bdf8",
  },
  MED_STUDENT: {
    id: "MED_STUDENT",
    name: "의대생",
    genders: ["MALE", "FEMALE"],
    ageRange: [20, 26],
    passive: "시체 사망 경과 시간을 대략 파악",
    color: "#2dd4bf",
  },
  DETECTIVE: {
    id: "DETECTIVE",
    name: "탐정",
    genders: ["MALE", "FEMALE"],
    ageRange: [27, 45],
    passive: "돋보기 조사 시 흉기 계열 힌트 1줄 추가",
    color: "#f59e0b",
  },
  REPORTER: {
    id: "REPORTER",
    name: "기자",
    genders: ["MALE", "FEMALE"],
    ageRange: [25, 40],
    passive: "총성·폭발·비명 알림 시 발생 층수 정확 표기, 플레이어 감시 재사용 30초",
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
    passive: "기본 이동 속도 5% 빠름",
    color: "#facc15",
  },
  SOLDIER: {
    id: "SOLDIER",
    name: "군인",
    genders: ["MALE"],
    ageRange: [21, 35],
    passive: "기관총·소총 기본 저격 가능. 근접 플레이어 살해 면역(독살·저격·폭탄·드라이아이스로만 사망)",
    color: "#84cc16",
  },
};

export const MALE_NAMES = ["김도윤", "박준서", "이민재", "정현우", "최시우", "강태오", "윤지호"] as const;
export const FEMALE_NAMES = ["이서연", "최하은", "한소희", "김지유", "박수빈", "정채원", "윤서아"] as const;

export function jobName(job: JobId | ""): string {
  if (!job) return "-";
  return JOBS[job].name;
}
