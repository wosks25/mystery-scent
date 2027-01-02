import type { FloorId } from "./types";

export type TutorialRole = "citizen" | "killer";

/** 서버 → 연습 중인 사람: 지금 할 일 */
export interface TutorialMessage {
  role: TutorialRole;
  /** TUTORIAL_STEPS[role] 의 몇 번째인지 */
  index: number;
  /** 지금 가야 할 곳 (다른 층이면 그쪽으로 가는 계단·엘리베이터). 없으면 null */
  target: { floor: FloorId; x: number; y: number; label: string } | null;
  /** 틀렸을 때 다시 해 보라는 안내 */
  hint: string;
  done: boolean;
}

/** 화면에 보이는 한 단계. [E] 처럼 대괄호로 감싼 글자는 키 모양으로 그린다. */
export interface TutorialStepText {
  id: string;
  title: string;
  pc: string;
  touch: string;
  /** 왜 하는지 한 줄 */
  why: string;
}

export const TUTORIAL_STEPS: Record<TutorialRole, TutorialStepText[]> = {
  citizen: [
    { id: "move", title: "표시까지 걸어가세요", pc: "[W][A][S][D] 또는 방향키", touch: "왼쪽 아래 조이스틱", why: "노란 화살표가 갈 곳을 가리킵니다." },
    { id: "farm", title: "101호 서랍을 뒤지세요", pc: "서랍 앞에서 [E]", touch: "서랍 앞에서 [E] 버튼", why: "문은 다가가면 열립니다. 반짝이는 가구에서 도구를 얻습니다." },
    { id: "travel", title: "비명! 2층으로 올라가세요", pc: "계단 앞에서 [E] → 2층", touch: "계단 앞에서 [E] 버튼 → 2층", why: "비명·총성·폭발은 모두에게 들립니다." },
    { id: "corpse", title: "시체를 찾아 신고하세요", pc: "시체가 보이면 왼쪽 빨간 [🚨 시체 신고] 버튼 또는 [G]", touch: "시체가 보이면 왼쪽 빨간 [🚨 시체 신고] 버튼", why: "다가가지 않아도 신고됩니다. 신고하면 모두의 지도에 위치가 뜹니다." },
    { id: "magnifier", title: "돋보기로 시체를 조사하세요", pc: "시체 옆에서 [1]로 돋보기를 고르고 [Space]", touch: "시체 옆에서 파란 [사용] 버튼", why: "흉기와 범인의 흔적이 나옵니다. 결과는 수첩에 남습니다." },
    { id: "witness", title: "목격자에게 물어보세요", pc: "순찰 경비 옆에서 [E]", touch: "순찰 경비 옆에서 [E] 버튼", why: "최근에 지나간 사람을 알려 줍니다. 이름을 기억하세요." },
    { id: "breaker", title: "정전! 차단기를 올리세요", pc: "1층 관리실 차단기 앞에서 [E]", touch: "1층 관리실 차단기 앞에서 [E] 버튼", why: "살인마가 퓨즈를 내리면 바로 앞만 보입니다." },
    { id: "cctv", title: "CCTV를 켜 보세요", pc: "옆 모니터 앞에서 [E]", touch: "옆 모니터 앞에서 [E] 버튼", why: "층마다 누가 오가는지 볼 수 있습니다." },
    { id: "body", title: "피 묻은 사람을 찾으세요", pc: "로비의 두 사람 옆에서 [T]", touch: "로비의 두 사람 옆에서 [T] 버튼", why: "혈흔·흙·먼지·젖은 옷이 보입니다." },
    { id: "call", title: "추리를 소집하세요", pc: "추리대 앞에서 [E]", touch: "추리대 앞에서 [E] 버튼", why: "추리는 한 판에 단 한 번뿐입니다." },
    { id: "vote", title: "살인마를 지목하세요", pc: "투표 창에서 이름을 누르세요", touch: "투표 창에서 이름을 누르세요", why: "목격된 사람, 피가 묻은 사람은 누구였나요?" },
  ],
  killer: [
    { id: "weapon", title: "흉기를 구하세요", pc: "101호 서랍 앞에서 [E]", touch: "101호 서랍 앞에서 [E] 버튼", why: "당신이 살인마입니다. 흉기는 처음부터 주어지지 않습니다." },
    { id: "kill", title: "102호 입주민을 살해하세요", pc: "바로 옆에서 식칼을 고르고 [Space]", touch: "바로 옆에서 빨간 [살해] 버튼", why: "칼은 비명이 나고 옷에 피가 묻습니다." },
    { id: "wipe", title: "현장의 흔적을 지우세요", pc: "시체 옆에서 증거인멸봉투를 고르고 [Space]", touch: "시체 옆에서 증거인멸봉투를 누르고 [사용]", why: "돋보기로 조사해도 흉기 단서가 나오지 않습니다. 피웅덩이는 남습니다." },
    { id: "wash", title: "옷의 피를 씻으세요", pc: "화장실 세면대 앞에서 [E]", touch: "화장실 세면대 앞에서 [E] 버튼", why: "씻으면 옷이 젖습니다. 마를 때까지 사람을 피하세요." },
    { id: "steal", title: "물건을 훔치세요", pc: "로비의 사람에게 바짝 붙어 [F]", touch: "로비의 사람에게 바짝 붙어 [F] 버튼", why: "상대는 도둑맞은 줄 모릅니다. 근처에 경찰이 있으면 할 수 없습니다." },
    { id: "give", title: "식칼을 넘겨 누명을 씌우세요", pc: "식칼을 고르고 바짝 붙어 [R]", touch: "식칼을 누르고 바짝 붙어 [R] 버튼", why: "흉기가 다른 사람 가방에서 나오게 됩니다." },
    { id: "radar", title: "지도로 다음 목표를 찾으세요", pc: "[F6]", touch: "오른쪽 위 [☰] → 비상도", why: "살인마 지도에는 NPC가 빨간 점으로 보입니다." },
    { id: "blackout", title: "옥상에서 전기를 끊으세요", pc: "엘리베이터로 옥상에 가서 배전반 앞에서 [E]", touch: "엘리베이터로 옥상에 가서 배전반 앞에서 [E] 버튼", why: "시민은 앞이 안 보이지만 당신은 그대로 보입니다." },
    { id: "silent", title: "밧줄로 조용히 살해하세요", pc: "옥상 관리원 옆에서 밧줄을 고르고 [Space]", touch: "옥상 관리원 옆에서 밧줄을 누르고 [살해]", why: "밧줄은 비명도 피도 없습니다. 실제 게임은 살해 뒤 1분을 기다립니다." },
    { id: "stealth", title: "은신하세요", pc: "[C]", touch: "오른쪽 위 [은신하기] 버튼", why: "둔기·교살·총으로 죽인 직후 10초 안에만 쓸 수 있습니다." },
  ],
};
