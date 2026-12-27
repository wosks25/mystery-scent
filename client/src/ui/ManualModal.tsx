import { useEffect, useState } from "react";
import { ITEMS, JOBS, JOB_IDS, type ItemCategory } from "@mystery/shared";
import { useBackdropClose } from "./useBackdropClose";

const CATEGORY_LABEL: Record<ItemCategory, string> = {
  MURDER_WEAPON: "살해도구 (살인마만 사용)",
  MURDER_SUPPORT: "살인 보조 · 소지형 패시브",
  DEDUCTION_TOOL: "추리·조사 도구",
  EVIDENCE: "증거품 (부산물)",
};

interface Page {
  title: string;
  body: Array<string | [string, string]>;
}

function pages(): Page[] {
  const items = (cat: ItemCategory): Array<[string, string]> =>
    Object.values(ITEMS).filter((def) => def.category === cat).map((def) => [def.name, `${def.desc}${def.who ? ` (사용: ${def.who})` : ""}`]);
  return [
    {
      title: "게임 흐름",
      body: [
        "모두 이름·나이·성별·직업을 받고 랜덤 도구 5개를 받습니다. 잠시 뒤 그중 1명이 몰래 살인마가 됩니다.",
        "살인마는 NPC와 플레이어를 죽이고, 시민은 단서를 모아 1층 추리대에서 살인마를 지목합니다.",
        ["시민 승리", "단판 추리에서 살인마 지목 / 살인마가 5분 안에 첫 살인 실패 / 살인마 퇴장"],
        ["살인마 승리", "NPC+플레이어 합산 사망 5명(6인 판은 6명) / 오추리·동점 / 시민 전멸"],
      ],
    },
    {
      title: "추리대 · 투표",
      body: [
        "NPC가 방장 설정 수(1~3명) 이상 죽으면 추리대가 열립니다. (맨션: 1층 로비 · 향수: 1층 식당 · 사죄: 1층 교무실)",
        "생존자 3명 이상(생존자가 3명 이하면 2명)이 추리대 주변에 모여야 소집됩니다.",
        "한 게임에 단 1번! 최다 득표자가 살인마면 시민 승리, 틀리거나 동점이면 즉시 살인마 승리입니다.",
        "추리 중에는 아무도 살해할 수 없습니다.",
      ],
    },
    {
      title: "살인마 특수 기능",
      body: [
        ["넘기기·훔치기", "상대에게 바짝 붙어 내 물건을 몰래 넣거나(누명) 상대 물건을 훔칩니다. 둘이 대기시간 2분을 함께 씁니다. 근처에 경찰이 있으면 불가."],
        ["총기 명중", "명중률은 군인 90%(저격도 90%), 경찰 일반 90%·저격 80%, 그 밖의 남성 일반 90%·저격 50%, 여성 10%입니다. 멀수록 최대 30%까지 떨어집니다. 빗나가도 총성은 모두에게 들립니다."],
        ["장거리 저격", "석궁(남성), 기관총·소총(군인·경찰 또는 레이저사이트)으로 먼 대상을 쏠 수 있습니다. 저격이 빗나가면 120초 알리바이 타이머."],
        ["살인 후 은신", "둔기·교살·총기 살해 직후 10초 안에 C를 눌러 고르면 2분간 은신(플레이어 감시에는 보임). 은신 중 C를 다시 누르면 해제."],
        ["살인 쿨타임", "살해 후 1분 30초 동안 다음 살해 불가."],
        ["정전", "퓨즈(맨션 옥상 504호 · 향수 1층 관리실 · 사죄 2층 설비실)를 살인마가 내리면 모든 층이 어두워져 바짝 붙어야 서로 보입니다(살인마·손전등은 예외). 누구나 차단기나 배전반 퓨즈를 올려 복구할 수 있습니다."],
        ["얼음 퓨즈", "얼음을 퓨즈에 올려두면 40초 뒤 녹아 정전됩니다. 그사이 알리바이를 만드세요. 녹기 전에는 누구든 퓨즈 앞에서 E로 치울 수 있습니다."],
        ["잠긴 상자", "향수 창고 공구상자 · 사죄 체육창고 상자는 살인마만 뒤질 수 있습니다."],
        ["방어 규칙", "군인과 총기 소지자는 근접 살해 불가 (독·저격·폭탄·드라이아이스만). 살인마가 군인이면 총기 소지자는 근접 가능."],
      ],
    },
    {
      title: "몸 상태 · 세척",
      body: [
        ["혈흔 3단계", "보임(피웅덩이 48px 접촉·출혈 살해) → 씻음(세탁기로 세척, 옷이 젖음) → 없음. 몸상태 확인은 '보임'만, 루미놀은 '씻음'까지 잡아냅니다."],
        ["흙", "야외에 나가면 묻습니다. 세면대에서 씻으면 옷이 젖지 않습니다."],
        ["먼지", "먼지 쌓인 곳(맨션 2층 창고·옥상 501호, 향수 여객선 화물칸)에 들어가면 묻습니다."],
        ["옷 젖음", "실내에서 2분, 야외에서는 훨씬 빨리 마릅니다."],
        ["비옷", "착용 중 혈흔을 한 번 막고 피묻은 비옷(증거품)으로 바뀝니다."],
      ],
    },
    {
      title: "흔적 종류 (시체상태 / 돋보기)",
      body: [
        ["사용 직업", "시체상태: 의사·의대생·경찰 / 돋보기: 경찰·탐정·의대생 / 독판별: 의사. 누가 보든 같은 문구가 나옵니다."],
        ["총기", "탄환 상처 / 탄피"],
        ["석궁", "굵은 화살대 / 화살깃·화살 흠집"],
        ["둔기 (방망이·파이프)", "시퍼런 멍 / 쓰러진 집기·부딪힌 자국"],
        ["교살 (밧줄·넥타이)", "목의 압박 자국 / 찢어진 천 조각·단추"],
        ["칼 (식칼·단도)", "찔린 자상 / 비어 있는 칼집"],
        ["폭탄", "까맣게 그을림 / 그을음·파편"],
        ["독 · 드라이아이스", "외상 없음 / 흔적 없음 (독판별만 종류를 알려줌)"],
        ["돋보기 문구", "시체가 놓인 장소(방·복도·화장실·창고·운동장·해변·여객선 등)에 따라 문장이 달라집니다."],
        ["증거인멸 후", "둘 다 이상 없음"],
      ],
    },
    { title: "직업", body: JOB_IDS.map((id) => [JOBS[id].name, JOBS[id].passive] as [string, string]) },
    { title: CATEGORY_LABEL.MURDER_WEAPON, body: items("MURDER_WEAPON") },
    { title: CATEGORY_LABEL.MURDER_SUPPORT, body: [...items("MURDER_SUPPORT"), ...items("EVIDENCE")] },
    { title: CATEGORY_LABEL.DEDUCTION_TOOL, body: items("DEDUCTION_TOOL") },
    {
      title: "단축키",
      body: [
        ["WASD · 방향키", "이동 (휴대폰은 왼쪽 아래 조이스틱)"],
        ["E", "가까운 파밍·쓰레기통·시체·시설·가구 상호작용 (문은 다가가면 자동으로 열림)"],
        ["클릭", "대상 선택 (살해도구·몸상태·몸수색 등의 대상)"],
        ["1~9", "퀵슬롯 고르기 (고른 칸을 한 번 더 누르면 사용)"],
        ["Space", "고른 퀵슬롯 사용 — 살해도구는 대상을 안 골라도 가장 가까운 사람에게"],
        ["F", "살인마: 붙어 있는 플레이어 가방에서 무작위로 훔치기"],
        ["R", "살인마: 고른 퀵슬롯 물건을 붙어 있는 플레이어에게 넘기기"],
        ["Tab", "내 아이템 설명"],
        ["F5", "이 설명서 (←/→ 페이지)"],
        ["F6", "현재 층 비상도"],
        ["F7", "내 몸 상태"],
        ["F8", "내 프로필"],
        ["F9", "초대 링크 복사 (링크로 들어온 친구는 방 코드가 미리 채워짐)"],
      ],
    },
  ];
}

/** F5 게임 설명서: 좌우 화살표로 페이지를 넘긴다. */
export function ManualModal({ onClose }: { onClose: () => void }) {
  const backdrop = useBackdropClose(onClose);
  const list = pages();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") setIndex((i) => Math.min(list.length - 1, i + 1));
      if (event.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [list.length, onClose]);
  const page = list[index]!;
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4" {...backdrop}>
      <div className="flex max-h-full w-full max-w-lg flex-col rounded-2xl border border-sky-700 bg-slate-900 p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-sky-300">게임 설명서 (F5) · {page.title}</h2>
          <button type="button" onClick={onClose} className="px-2 text-sm font-bold text-slate-400">✕</button>
        </div>
        <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto">
          {page.body.map((line, i) => (
            <li key={i} className="rounded-lg bg-slate-950 px-3 py-2 text-xs leading-relaxed text-slate-200">
              {typeof line === "string" ? line : (<><strong className="text-amber-200">{line[0]}</strong> — {line[1]}</>)}
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between">
          <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)} className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 disabled:opacity-40">← 이전</button>
          <span className="font-mono text-xs text-slate-400">{index + 1} / {list.length}</span>
          <button type="button" disabled={index === list.length - 1} onClick={() => setIndex(index + 1)} className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 disabled:opacity-40">다음 →</button>
        </div>
      </div>
    </div>
  );
}
