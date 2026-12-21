import { useEffect, useState } from "react";
import { ITEMS, JOBS, JOB_IDS, type ItemCategory } from "@mystery/shared";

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
        "NPC가 방장 설정 수(1~3명) 이상 죽으면 1층 로비 추리대가 열립니다.",
        "생존자 3명 이상(생존자가 3명 이하면 2명)이 추리대 주변에 모여야 소집됩니다.",
        "한 게임에 단 1번! 최다 득표자가 살인마면 시민 승리, 틀리거나 동점이면 즉시 살인마 승리입니다.",
        "추리 중에는 아무도 살해할 수 없습니다.",
      ],
    },
    {
      title: "살인마 특수 기능",
      body: [
        ["넘기기·훔치기", "상대에게 바짝 붙어 내 물건을 몰래 넣거나(누명) 상대 물건을 훔칩니다. 근처에 경찰이 있으면 불가."],
        ["장거리 저격", "석궁(남성), 기관총·소총(군인·경찰 또는 레이저사이트). 복도 50% / 야외 33%. 실패하면 120초 알리바이 타이머."],
        ["살인 후 은신", "둔기·교살·총기 살해 직후 10초 안에 고르면 2분간 은신(플레이어 감시에는 보임)."],
        ["살인 쿨타임", "살해 후 1분 30초 동안 다음 살해 불가."],
        ["정전", "옥상 504호 배전반 퓨즈. 1층 관리실 차단기를 올릴 때까지 실내가 어둡습니다."],
        ["방어 규칙", "군인과 총기 소지자는 근접 살해 불가 (독·저격·폭탄·드라이아이스만). 살인마가 군인이면 총기 소지자는 근접 가능."],
      ],
    },
    {
      title: "몸 상태 · 세척",
      body: [
        ["혈흔", "출혈 살해나 피웅덩이(48px) 접촉 시. 3층 세탁기로 무제한 세척, 대신 옷이 젖습니다. 루미놀에는 계속 걸립니다."],
        ["흙", "야외에 나가면 묻습니다. 1층 관리실·공용 화장실 세면대에서 씻으면 옷이 젖지 않습니다."],
        ["먼지", "2층 창고·옥상 501호에 들어가면 묻습니다."],
        ["옷 젖음", "실내에서 2분, 야외에서는 훨씬 빨리 마릅니다."],
        ["비옷", "착용 중 혈흔을 한 번 막고 피묻은 비옷(증거품)으로 바뀝니다."],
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
        ["Tab", "내 프로필"],
        ["F5", "이 설명서 (←/→ 페이지)"],
        ["F6", "현재 층 비상도"],
        ["F7", "내 몸 상태"],
        ["F8", "내 아이템 설명"],
      ],
    },
  ];
}

/** F5 게임 설명서: 좌우 화살표로 페이지를 넘긴다. */
export function ManualModal({ onClose }: { onClose: () => void }) {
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
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4" onClick={onClose}>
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
