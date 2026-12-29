import { useEffect, useState } from "react";
import { useBackdropClose } from "./useBackdropClose";

export type TutorialRole = "citizen" | "killer";

interface Step {
  title: string;
  lines: string[];
}

const STEPS: Record<TutorialRole, Step[]> = {
  citizen: [
    {
      title: "생존자의 목표",
      lines: [
        "이 안에 살인마가 한 명 숨어 있습니다. 단서를 모아 누가 살인마인지 알아내세요.",
        "추리는 한 판에 단 한 번. 맞히면 시민 승리, 틀리거나 동점이면 살인마 승리입니다.",
        "살인마가 5분 안에 첫 살인을 못 하면 시민이 이깁니다.",
      ],
    },
    {
      title: "돌아다니며 도구 모으기",
      lines: [
        "PC는 WASD·방향키, 휴대폰은 왼쪽 아래 조이스틱으로 움직입니다.",
        "노란 돋보기 표시가 있는 가구 앞에서 E(휴대폰은 E 버튼)를 누르면 물건을 줍습니다. 추리도구가 더 자주 나옵니다.",
        "가방 물건은 아래 퀵슬롯에서 1~9로 고르고 Space(휴대폰은 [사용])로 씁니다. Tab으로 설명을 볼 수 있습니다.",
      ],
    },
    {
      title: "내 직업이 할 수 있는 일",
      lines: [
        "F8 프로필에서 내 직업을 확인하세요. 직업마다 쓸 수 있는 조사 도구가 다릅니다.",
        "돋보기: 경찰·탐정·의대생·감식반 / 시체상태: 의사·의대생·경찰·감식반 / 독판별: 의사. Q 능력: 정비공 원격 퓨즈, 학생 전력 질주, 기자 긴급 속보. 탐정은 돋보기로 범행 경과 시간도 봅니다.",
        "도구를 못 쓰는 직업이라도 주운 도구를 쓸 수 있는 사람에게 건네거나, 몸상태 확인으로 수상한 사람을 찾을 수 있습니다.",
      ],
    },
    {
      title: "시체를 찾았다면",
      lines: [
        "시체를 E로 처음 확인하면 신고되어 모두의 비상도(F6)에 💀 위치가 표시됩니다. 아무도 못 찾으면 60초 뒤 자동으로 공개됩니다.",
        "누가 죽으면 모든 화면에 '어딘가에서 살인이 발생하였습니다'가 뜹니다. 장소는 직접 찾아야 합니다.",
        "시체 가까이에서 돋보기·시체상태·독판별을 쓰면 흉기의 흔적이 나옵니다 (탄피 → 총, 칼집 → 칼 등).",
        "근접 살인 현장에서는 돋보기로 범인의 성별·나이대·직업군·옷 색 중 한 가지가 나올 수 있습니다.",
        "후추스프레이를 뿌리면 가까운 사람을 2.5초 멈춰 세울 수 있습니다. 쫓길 때 쓰세요.",
        "피웅덩이를 밟으면 내 옷에도 피가 묻으니 조심하세요. 조사 결과는 수첩에 자동으로 기록됩니다.",
      ],
    },
    {
      title: "몸상태 확인 (T)",
      lines: [
        "누구나 T(휴대폰은 [몸상태] 버튼)로 바로 옆 사람의 혈흔·흙·먼지·옷 젖음을 볼 수 있습니다. 15초마다 한 번.",
        "씻으면 무엇을 씻든 옷이 젖습니다. 옷이 젖은 사람은 최근에 무언가를 씻은 사람입니다.",
        "흙은 야외, 먼지는 창고 같은 곳에서 묻습니다. 그 사람이 어디 있었는지 짐작할 수 있습니다.",
        "피·흙·물이 묻은 사람은 바닥에 붉은·갈색·물 발자국을 남깁니다. 피가 묻은 사람은 몸에 붉은 얼룩도 보입니다.",
      ],
    },
    {
      title: "목격자에게 묻기 · CCTV",
      lines: [
        "복도를 도는 순찰 NPC에게 다가가 E를 누르면 최근에 지나간 사람을 알려줍니다.",
        "관리실·행정실의 CCTV 모니터 앞에서 E를 누르면 각 층 계단·엘리베이터 쪽을 실시간으로 볼 수 있습니다. 비명이 들리면 CCTV로 누가 움직이는지 확인해 보세요.",
        "살인 시각 근처에 그 길을 지나간 사람이 누구였는지 맞춰 보세요.",
        "채팅 옆 🤫 버튼으로 속삭임을 고르면 가까이 있는 사람에게만 말이 보입니다.",
      ],
    },
    {
      title: "정전과 비상도",
      lines: [
        "살인마가 퓨즈를 내리면 모든 층이 어두워져 바짝 붙어야 서로 보입니다. 차단기나 배전반 퓨즈를 올려 복구하세요.",
        "F6 비상도에서 추리대·퓨즈·차단기·씻는 곳·쓰레기통 위치를 볼 수 있습니다.",
        "빨갛게 깜빡이며 삐삐 소리가 나는 방에는 폭탄이 있습니다. 터지면 방 안 사람이 모두 죽으니 바로 나가세요.",
        "총성·폭발·비명이 나면 화면 가장자리 화살표가 그쪽을 가리킵니다. 죽으면 유령이 되어 위쪽 [관전]으로 다른 사람을 따라 볼 수 있습니다.",
      ],
    },
    {
      title: "추리대에서 지목하기",
      lines: [
        "사망자(NPC+플레이어)가 방장이 정한 수 이상이면 추리대가 열립니다.",
        "생존자 3명(생존자가 3명 이하면 2명)이 추리대 주변에 모여 E를 누르면 40초 투표가 시작됩니다.",
        "충분히 단서를 모은 뒤 소집하세요. 기회는 한 번뿐입니다.",
      ],
    },
  ],
  killer: [
    {
      title: "살인마의 목표",
      lines: [
        "당신이 살인마입니다. 다른 사람들은 아직 모릅니다.",
        "NPC와 플레이어를 합쳐 정해진 수만큼 죽이면 승리합니다 (위쪽 사망 수 표시 참고).",
        "5분 안에 첫 살인을 하지 못하면 패배합니다. 시민들의 추리에서 지목당해도 패배합니다.",
        "살아남은 시민이 나 혼자뿐인 1:1이 되면 승리합니다. 첫 살인 전에 한 번, 가방 창의 [살인마 포기하기]로 역할을 넘길 수 있습니다.",
      ],
    },
    {
      title: "살해하기",
      lines: [
        "퀵슬롯에서 살해도구를 고르고 Space(휴대폰은 빨간 [살해] 버튼)를 누르면 가장 가까운 대상에게 씁니다.",
        "한 번 죽이면 1분 30초 동안 다시 죽일 수 없습니다.",
        "로비에서 '플레이어 살인 금지'면 NPC만 노릴 수 있습니다 (폭탄만은 방 안 플레이어도 죽임). 군인은 폭탄·드라이아이스로만 죽고, 총을 가진 사람은 근접 무기로 죽일 수 없습니다.",
      ],
    },
    {
      title: "소리를 조심하기",
      lines: [
        "칼·둔기는 비명, 총은 총성, 폭탄은 폭발음이 나고 어느 층에 있든 모두에게 들리며, 같은 층 사람에게는 방향까지 표시됩니다.",
        "폭탄이 설치된 방은 모두에게 빨갛게 보이고, 터질 때 그 방에 있으면 나도 죽습니다.",
        "밧줄·넥타이·독·드라이아이스·석궁은 소리가 나지 않습니다. 소음기가 있으면 총성도 사라집니다.",
        "녹음테이프로 가짜 비명을 내서 시선을 돌릴 수 있습니다.",
      ],
    },
    {
      title: "증거 지우기",
      lines: [
        "피가 나는 살인은 옷에 혈흔이 묻습니다. 세면대·세탁기에서 씻을 수 있지만 옷이 젖어 티가 납니다.",
        "비옷을 입으면 혈흔을 한 번 막아 줍니다. 증거인멸봉투를 시체에 쓰면 조사 도구에 '이상 없음'으로 나옵니다.",
        "시민들은 T키로 누구든 몸상태를 볼 수 있습니다. 씻은 직후엔 사람을 피하세요.",
        "피가 묻은 채 걸으면 붉은 발자국이 남고 몸에도 피 얼룩이 보입니다. 시체는 60초 뒤 모두의 지도에 공개됩니다.",
        "칼·둔기·교살로 죽이면 현장에 내 성별·나이대·직업군·옷 색 중 하나가 흔적으로 남을 수 있습니다. 증거인멸봉투로 지우세요.",
      ],
    },
    {
      title: "훔치기·넘기기로 누명 씌우기",
      lines: [
        "플레이어에게 바짝 붙어 F로 가방에서 무작위 물건을 훔치고, R로 고른 물건을 몰래 넣을 수 있습니다.",
        "피 묻은 비옷이나 흉기를 넘기면 누명을 씌울 수 있습니다. 둘은 2분 대기시간을 함께 쓰고, 근처에 경찰이 있으면 안 됩니다.",
      ],
    },
    {
      title: "정전·은신·지도",
      lines: [
        "퓨즈를 내리면 모든 층이 정전됩니다 (살인마는 그대로 보입니다). 얼음을 퓨즈에 올려 두면 40초 뒤 정전되어 알리바이를 만들 수 있습니다.",
        "칼·둔기·교살·총 살해 직후 10초 안에 C를 누르면 30초간 은신합니다. 모습과 발자국은 숨겨지지만 자동문·문소리는 그대로 남습니다.",
        "F6 비상도를 열면 모든 NPC 위치가 빨간 점으로 실시간 표시됩니다.",
      ],
    },
    {
      title: "목격자·CCTV 조심하기",
      lines: [
        "복도를 도는 순찰 NPC는 지나간 사람을 기억했다가 시민이 물으면 알려줍니다.",
        "순찰 경로를 피해 다니거나, 은신 중에 지나가면 기억에 남지 않습니다.",
        "계단·엘리베이터 앞은 CCTV에 찍힙니다. 정전을 일으키면 CCTV도 꺼집니다.",
        "추리 투표가 열리면 자연스럽게 다른 사람을 지목하세요.",
      ],
    },
  ],
};

const SEEN_KEY = (role: TutorialRole) => `mystery-scent:tutorial:${role}`;

export function tutorialSeen(role: TutorialRole): boolean {
  try {
    return localStorage.getItem(SEEN_KEY(role)) === "1";
  } catch {
    return false;
  }
}

function markSeen(role: TutorialRole): void {
  try {
    localStorage.setItem(SEEN_KEY(role), "1");
  } catch {
    // 저장이 막혀 있으면 다음 판에 다시 보일 뿐이다
  }
}

/** 생존자·살인마 튜토리얼: 단계별 카드. 다 보거나 닫으면 다시 자동으로 뜨지 않는다 (설명서에서 다시 보기). */
export function TutorialModal({ role, onClose }: { role: TutorialRole; onClose: () => void }) {
  const steps = STEPS[role];
  const [index, setIndex] = useState(0);
  const close = () => {
    markSeen(role);
    onClose();
  };
  const backdrop = useBackdropClose(close);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") setIndex((i) => Math.min(steps.length - 1, i + 1));
      if (event.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [steps.length]);
  const step = steps[index]!;
  const last = index === steps.length - 1;
  const killer = role === "killer";
  return (
    <div className="absolute inset-0 z-[44] flex items-center justify-center bg-slate-950/70 p-2 sm:p-4" {...backdrop}>
      <div
        className={`flex max-h-full w-full max-w-md flex-col overflow-y-auto rounded-2xl border-2 p-4 shadow-2xl ${killer ? "border-rose-600 bg-rose-950/95" : "border-emerald-600 bg-slate-900/95"}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className={`text-xs font-black tracking-widest ${killer ? "text-rose-300" : "text-emerald-300"}`}>
            {killer ? "살인마 튜토리얼" : "생존자 튜토리얼"} · {index + 1}/{steps.length}
          </span>
          <button type="button" onClick={close} className="px-2 text-sm font-bold text-slate-400">✕</button>
        </div>
        <h2 className={`mt-1 text-lg font-extrabold ${killer ? "text-rose-100" : "text-emerald-100"}`}>{step.title}</h2>
        <ul className="mt-2 space-y-1.5">
          {step.lines.map((line) => (
            <li key={line} className="rounded-lg bg-slate-950/70 px-3 py-2 text-xs leading-relaxed text-slate-200">{line}</li>
          ))}
        </ul>
        <div className="mt-3 flex items-center gap-2">
          <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)} className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 disabled:opacity-40">← 이전</button>
          <div className="flex flex-1 justify-center gap-1">
            {steps.map((_, i) => (
              <span key={i} className={`h-1.5 w-1.5 rounded-full ${i === index ? (killer ? "bg-rose-300" : "bg-emerald-300") : "bg-slate-600"}`} />
            ))}
          </div>
          {last ? (
            <button type="button" onClick={close} className={`rounded-lg px-3 py-2 text-xs font-black text-white ${killer ? "bg-rose-600" : "bg-emerald-600"}`}>시작하기</button>
          ) : (
            <button type="button" onClick={() => setIndex(index + 1)} className={`rounded-lg px-3 py-2 text-xs font-black text-white ${killer ? "bg-rose-600" : "bg-emerald-600"}`}>다음 →</button>
          )}
        </div>
        <button type="button" onClick={close} className="mt-2 text-[11px] text-slate-400 underline">건너뛰기 (설명서 F5에서 다시 볼 수 있음)</button>
      </div>
    </div>
  );
}
