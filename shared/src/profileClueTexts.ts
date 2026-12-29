/**
 * 돋보기 [현장 추가 단서]: 근접 살인에서만 남는 범인 프로필 속성 흔적 문구.
 * 총기·석궁·독극물·폭발·드라이아이스 살인에는 남지 않는다.
 * 살해 순간 서버가 속성 1가지(성별·나이대·직업군·옷 색 계열)만 골라 저장한다 (확률 PROFILE_CLUE_CHANCE).
 */
export const PROFILE_CLUE_CHANCE = 0.65;

/** 문구가 있는 근접 무기 */
export type ClueWeapon = "knife" | "dagger" | "baseball_bat" | "pipe" | "rope" | "necktie";

/** 미구현·획득 불가 근접 무기 → 비슷한 문구를 빌려 쓴다 (줄 종류는 단어만 바꿈) */
export const CLUE_WEAPON_ALIAS: Record<string, { base: ClueWeapon; swap?: [string, string] }> = {
  knife: { base: "knife" },
  dagger: { base: "dagger" },
  jackknife: { base: "dagger" },
  baseball_bat: { base: "baseball_bat" },
  pipe: { base: "pipe" },
  hammer: { base: "pipe", swap: ["파이프", "망치"] },
  wrench: { base: "pipe", swap: ["파이프", "스패너"] },
  rope: { base: "rope" },
  fishing_line: { base: "rope", swap: ["밧줄", "가는 줄"] },
  wire: { base: "rope", swap: ["밧줄", "가는 줄"] },
  necktie: { base: "necktie" },
};

export const GENDER_CLUES: Record<ClueWeapon, { MALE: string; FEMALE: string }> = {
  knife: {
    MALE: "깊게 내리찍힌 자상 각도와 바닥에 찍힌 270mm대 큰 신발 자국으로 보아 건장한 남성의 범행으로 보인다.",
    FEMALE: "칼등에 체중을 실어 여러 차례 찌른 흔적과 옆에 남은 작은 여성용 신발 자국이 확인된다.",
  },
  dagger: {
    MALE: "피해자를 단번에 제압하며 찌른 강한 완력 흔적과 함께 짧고 거친 남성 머리카락이 떨어져 있다.",
    FEMALE: "좁은 손폭으로 손잡이를 꽉 쥔 자국 옆에 가늘고 긴 머리카락 몇 올이 엉켜 있다.",
  },
  baseball_bat: {
    MALE: "넓은 보폭으로 크게 휘두른 타격 궤적과 큰 손아귀로 쥔 땀 자국이 남아 있다.",
    FEMALE: "두 손으로 바짝 당겨 짧게 여러 번 내려친 흔적과 좁은 보폭의 작은 발자국이 남아 있다.",
  },
  pipe: {
    MALE: "무거운 쇠파이프를 한 번에 내리친 깊은 충격흔과 큰 남성용 구두 자국이 찍혀 있다.",
    FEMALE: "파이프 끝을 끌며 들어 올린 긁힘 자국 옆으로 작은 발자국과 옅은 화장품 잔향이 남았다.",
  },
  rope: {
    MALE: "거친 밧줄을 맨손으로 세게 당긴 넓은 손바닥 마찰흔과 남성용 스킨 향이 희미하게 감돈다.",
    FEMALE: "밧줄을 손목에 한 번 더 감아 힘을 보탠 흔적과 함께 긴 머리카락이 매듭 틈에 끼어 있다.",
  },
  necktie: {
    MALE: "목을 강하게 조르며 밀착한 자리에 남성용 스킨 잔향과 거친 수염 부스러기가 떨어져 있다.",
    FEMALE: "뒤쪽에서 넥타이를 교차해 당긴 좁은 손폭 흔적과 옷깃에 묻은 옅은 화장품 자국이 보인다.",
  },
};

/** 나이대: young = 26세 이하, middle = 27~46세, old = 47세 이상 (PlayerState.ageBand 0 / 1~2 / 3) */
export type AgeGroup = "young" | "middle" | "old";
export function ageGroupOf(ageBand: number): AgeGroup {
  if (ageBand <= 0) return "young";
  if (ageBand >= 3) return "old";
  return "middle";
}

export const AGE_CLUES: Record<ClueWeapon, Record<AgeGroup, string>> = {
  knife: {
    young: "망설임 없이 빠르고 거칠게 연속으로 찌른 날 흔적과 윤기 있는 검은 머리카락이 떨어져 있다.",
    middle: "급소를 노려 침착하게 체중을 실은 자상 흔적과 새치가 한두 가닥 섞인 머리카락이 보인다.",
    old: "팔 힘보다 체중을 기대듯 천천히 깊게 누른 흔적과 흰머리가 많이 섞인 머리카락이 떨어져 있다.",
  },
  dagger: {
    young: "짧은 거리에서 민첩하게 파고든 좁은 회전 발자국과 젊은 검은 머리카락이 남아 있다.",
    middle: "반격을 막으며 안정적으로 제압한 흔적 옆에 새치가 살짝 섞인 머리카락이 떨어져 있다.",
    old: "몸싸움 중 호흡이 가빴는지 주변을 짚은 떨린 손자국과 희끗한 백발이 남아 있다.",
  },
  baseball_bat: {
    young: "빠른 스윙 속도로 주변까지 강하게 스친 흔적과 가벼운 운동화 자국이 남아 있다.",
    middle: "무리하게 휘두르지 않고 정확한 높이로 내려친 타격흔과 묵직한 성인 보폭이 남아 있다.",
    old: "방망이 끝을 바닥에 짚고 일어난 긁힘 자국과 미세하게 흔들린 타격 궤적이 보인다.",
  },
  pipe: {
    young: "무거운 파이프를 거침없이 여러 차례 휘두른 자국과 민첩하게 빠져나간 발자국이 남아 있다.",
    middle: "무게 중심을 낮춰 정확히 두 차례 내려친 흔적과 닳은 성인 구두 굽 자국이 찍혀 있다.",
    old: "파이프 무게에 밀려 끝부분이 바닥에 끌린 자국과 좁고 무거운 보폭이 길게 남아 있다.",
  },
  rope: {
    young: "피해자의 저항을 힘으로 빠르게 눌러 제압하며 바닥을 박찬 민첩한 발자국이 남아 있다.",
    middle: "뒤에서 중심을 단단히 버티며 일정한 힘으로 당긴 발자국과 새치 한 올이 남아 있다.",
    old: "팔 힘 대신 등 뒤로 체중을 실어 버틴 긴 끌림 자국과 흰머리가 밧줄 결에 걸려 있다.",
  },
  necktie: {
    young: "순간적으로 강하게 조르며 격하게 몸을 비튼 흔적과 젊은 검은 머리카락이 옷깃에 붙어 있다.",
    middle: "능숙하게 매듭을 당겨 단시간에 제압한 흔적과 새치가 드문드문 섞인 머리카락이 떨어져 있다.",
    old: "오래 버티지 못하고 무릎을 꿇으며 당긴 바닥 눌림 자국과 백발 몇 가닥이 남아 있다.",
  },
};

/**
 * 직업군 (11개 직업을 4·4·3으로): 한 직업을 바로 드러내면 1킬에 범인이 확정되므로 군으로 묶는다.
 * 감식반은 라텍스 장갑·약품을 다루므로 의료·생활군.
 */
export type JobGroup = "care" | "field" | "office";
export const JOB_GROUP: Record<string, JobGroup> = {
  DOCTOR: "care",
  MED_STUDENT: "care",
  HOUSEWIFE: "care",
  FORENSIC: "care",
  POLICE: "field",
  SOLDIER: "field",
  DETECTIVE: "field",
  MECHANIC: "field",
  OFFICE_WORKER: "office",
  REPORTER: "office",
  STUDENT: "office",
};
export const JOB_GROUP_LABEL: Record<JobGroup, string> = {
  care: "의료·생활군 (의사·의대생·주부·감식반)",
  field: "현장·제복군 (경찰·군인·탐정·정비공)",
  office: "사무·학업군 (회사원·기자·학생)",
};

export const JOB_CLUES: Record<ClueWeapon, Record<JobGroup, string>> = {
  knife: {
    care: "찌른 각도가 지나치게 깔끔하며, 주변에서 소독약이나 세제 계열의 옅은 향이 난다.",
    field: "방어 동작을 단번에 무력화한 제압 흔적과 단단한 작업화·군화 굽 자국이 남아 있다.",
    office: "날이 스친 자리에 볼펜 잉크 얼룩이 묻어 있고, 셔츠·교복 소매의 얇은 실밥이 떨어져 있다.",
  },
  dagger: {
    care: "급소를 정확히 겨눈 정교한 자상과 함께 얇은 라텍스·고무 재질이 쓸린 미세한 가루가 남았다.",
    field: "근접 제압 중 부딪힌 금속 벨트 버클 긁힘 자국과 두꺼운 가죽 마찰흔이 확인된다.",
    office: "몸싸움 중 주머니에서 튕겨 나온 듯한 구겨진 메모지 조각과 잉크 자국이 떨어져 있다.",
  },
  baseball_bat: {
    care: "타격 직후 주변을 닦아 내려 한 듯한 소독솜·물티슈 섬유 조각과 세제 향이 희미하게 남았다.",
    field: "상대 자세를 무너뜨린 뒤 정확히 내리친 흔적과 단단한 제복용 가죽 신발 자국이 뚜렷하다.",
    office: "크게 휘두르다 소지품이 부딪힌 흔적과 부러진 플라스틱 펜 파편이 떨어져 있다.",
  },
  pipe: {
    care: "녹슨 파이프를 천이나 고무 재질로 감싸 쥔 흔적과 옅은 약품·세제 향이 남아 있다.",
    field: "묵직한 타격을 흔들림 없이 제어한 발자국과 굽이 두꺼운 현장용 신발 자국이 찍혀 있다.",
    office: "파이프에 쓸린 자국 옆으로 흰 셔츠·정장 원단 보풀과 종이 부스러기가 흩어져 있다.",
  },
  rope: {
    care: "매듭 처리가 단정하고 밧줄 결 사이에서 소독용 알코올이나 섬유유연제 냄새가 올라온다.",
    field: "팔을 먼저 꺾어 움직임을 봉쇄한 제압 흔적과 거친 제복·코트 원단 보풀이 밧줄에 엉켜 있다.",
    office: "밧줄을 당기다 어긋난 자리에 볼펜 잉크가 묻어 있고, 가방 끈 금속 고리가 긁힌 자국이 남았다.",
  },
  necktie: {
    care: "목을 감은 매듭이 깔끔하며, 피해자 옷깃에 옅은 소독약·세제 잔향이 배어 있다.",
    field: "뒤에서 목과 어깨를 동시에 누른 익숙한 제압 흔적과 두꺼운 가죽 벨트 마찰 자국이 보인다.",
    office: "매듭을 당긴 손놀림이 익숙하며, 정장·교복 원단 실오라기가 넥타이 천에 엉켜 있다.",
  },
};

/**
 * 옷 색 계열: 옷은 플레이어 색으로 물든다. 10색을 4·4·2로 묶는다
 * (회색이 하나뿐이라 무채색만 따로 두면 1명이 바로 특정되므로 보라와 묶음).
 */
export const COLOR_GROUP_OF: Record<string, string> = {
  "#f472b6": "붉은·노란 계열",
  "#fb7185": "붉은·노란 계열",
  "#fb923c": "붉은·노란 계열",
  "#facc15": "붉은·노란 계열",
  "#38bdf8": "푸른·초록 계열",
  "#2dd4bf": "푸른·초록 계열",
  "#34d399": "푸른·초록 계열",
  "#a3e635": "푸른·초록 계열",
  "#a78bfa": "보라·회색 계열",
  "#e2e8f0": "보라·회색 계열",
};

export const COLOR_CLUES: Record<ClueWeapon, string> = {
  knife: "피해자 손톱 밑에 몸싸움 중 긁어낸 {색상계열} 옷감 섬유가 끼어 있다.",
  dagger: "칼날이 스친 바닥 틈새에 찢겨 떨어진 {색상계열} 소매 실밥이 보인다.",
  baseball_bat: "크게 휘두르다 주변에 스친 자리에 {색상계열} 외투 보풀이 묻어 있다.",
  pipe: "녹슨 파이프 끝단에 걸려 뜯겨 나간 {색상계열} 천 조각이 떨어져 있다.",
  rope: "거친 밧줄 마찰면에 엉겨 붙은 {색상계열} 상의 섬유 가닥이 확인된다.",
  necktie: "뒤에서 밀착해 조를 때 옮겨 붙은 {색상계열} 옷 보풀이 피해자 어깨에 남아 있다.",
};
