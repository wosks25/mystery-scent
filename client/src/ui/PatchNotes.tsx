import { useState } from "react";

/** 메인 화면 패치노트. 새 업데이트는 맨 위에 추가한다. */
interface PatchNote {
  date: string;
  title: string;
  items: string[];
}

export const PATCH_NOTES: PatchNote[] = [
  {
    date: "2026-12-31",
    title: "12.31 · 그래픽 효과",
    items: [
      "맵마다 다른 화면 톤: 맨션 누아르, 향수 청회색 밤, 사죄 낡은 형광등. 정전·은신 때는 색이 바래고 테두리가 어두워짐",
      "벽·가구 아래 접지 그림자, 캐릭터·시체 발밑 부드러운 그림자, 아주 옅은 필름 그레인",
      "손전등을 켜면 바라보는 방향으로 원뿔 불빛, 총구 섬광·폭발 빛, 정전 때 계단 비상등, CCTV 모니터 불빛",
      "야외·옥상 비, 창고 먼지, 폭발 불꽃·연기, 눈앞에서 생긴 시체의 핏방울",
      "소리 설정 창에서 '고급 그래픽 효과'를 끄면 필터·조명·파티클이 꺼짐",
      "드라이아이스가 터진 자리에 90초 동안 냉기 안개가 깔려 누구나 볼 수 있음",
      "발자국을 크게·테두리 있게, 색보정을 약하게 바꿔 피·흙·물 발자국과 옷 색이 잘 보이게",
    ],
  },
  {
    date: "2026-12-29",
    title: "12.29 오후 · 은신 조정, 현장 단서, 후추스프레이, 직업 능력",
    items: [
      "살인마 은신 2분 → 30초. 은신 중 모습과 발자국은 숨지만 자동문 열림·문소리·피웅덩이를 밟아 묻는 피는 그대로 남음",
      "돋보기 [현장 추가 단서]: 칼·둔기·교살 살인은 65% 확률로 범인의 성별·나이대·직업군·옷 색 계열 중 하나가 무기별 흔적으로 남음 (총·독·폭탄은 안 남음, 증거인멸봉투로 지워짐)",
      "새 아이템 후추스프레이(3회): 고른 사람, 안 고르면 가까이 보이는 사람을 2.5초 멈춤. 살인마가 뿌리면 0.5초",
      "정비공 능력 변경: 폭탄 해체 → Q(휴대폰 [퓨즈])로 어디서든 퓨즈 내리기·올리기, 쿨타임 6분",
      "학생 Q 전력 질주: 3초간 이동 +25%, 쿨타임 45초, 쓰는 동안 발소리가 크게 들림",
      "기자: Q 긴급 속보(가장 최근 시체가 있는 층을 모두에게 알림, 판당 1번), 순찰 NPC 증언 최근 5분·5명, 시작 아이템 전자팔찌",
      "탐정: T 몸상태 확인 쿨타임 7초, 돋보기로 범행 경과 시간(방금 전 / 1분 전쯤 / 오래전) 확인",
    ],
  },
  {
    date: "2026-12-29",
    title: "12.29 오전 · 체크리스트 반영",
    items: [
      "시체 신고: 시체를 처음 확인하면 모두의 비상도(F6)에 💀 위치 표시. 아무도 신고하지 않으면 60초 뒤 자동 공개",
      "폭탄 경고: 폭탄이 있는 방이 빨갛게 깜빡이고 삐삐 소리. 플레이어 살인 금지여도 폭탄은 방 안 사람을 죽임 (설치자 포함, 살인마가 폭사하면 시민 승리)",
      "새 직업 감식반(발자국 90초, 돋보기·시체상태·루미놀)·정비공 → 직업 11개",
      "군인은 폭탄·드라이아이스로만 죽음. 플레이어 살인 금지 방에는 군인이 나오지 않음",
      "발자국: 피는 빨강, 흙은 갈색, 젖은 옷은 물 발자국. 피가 묻으면 몸에도 얼룩이 보임",
      "소리 방향 표시: 총성·폭발·비명이 난 쪽을 화살표로 (방장이 로비에서 켜고 끔)",
      "유령 관전, 속삭임 채팅(🤫), 고정 NPC 증언, 방장 강퇴, 욕설 거르기",
      "원작 규칙: 시민 1명과 살인마만 남으면 살인마 승리, 살인마 포기(첫 살인 전 1번), 독 쿨타임은 사망 순간부터",
      "메인 화면 패치노트",
    ],
  },
  {
    date: "2026-12-28",
    title: "12.28 저녁 · 인원 확대와 시민 할거리",
    items: [
      "최대 10명. 인원에 따라 살인마 승리 사망 수 5~7명",
      "추리대는 NPC+플레이어 사망 수로 열림 (플레이어만 죽여도 열림), 투표 시간 40초",
      "T키(휴대폰 [몸상태])로 누구든 몸상태 확인, 15초 쿨타임. 몸상태 확인 아이템은 삭제",
      "순찰 NPC에게 말을 걸면 최근 지나간 사람을 알려 줌",
      "CCTV실: 관리실 모니터로 각 층 계단·엘리베이터 화면 보기",
      "생존자·살인마 튜토리얼, 메인 화면에서도 언제든 보기",
      "파밍: 살해도구 25% / 보조도구 20% / 추리도구 55%, 향수·사죄 파밍 지점 18곳씩",
      "의사·경찰은 매 판 포함, 최근 3판 살인마는 1% 확률로만 다시 살인마",
      "씻으면 피·흙·먼지가 한 번에 지워지고 옷이 젖음",
      "휴대폰: 투표창이 바로 뜨고 스크롤 가능, 앱을 다시 열 때 화면이 확대되는 문제 수정",
    ],
  },
  {
    date: "2026-12-28",
    title: "그 전 업데이트",
    items: [
      "감시카메라·응고제·녹음테이프 추가",
      "총은 거리가 멀수록 빗나가기 쉬움, 빗나가도 총성이 들림",
      "훔치기·건네주기 쿨타임 2분 공유, 정전 때 시야가 아주 좁아짐",
      "살인이 일어나면 모든 화면에 경고 문구, 추리대 투표에 닉네임 함께 표시",
      "돋보기는 경찰·탐정·의대생만, 조사 문구 교체",
    ],
  },
];

export function PatchNotes({ large = false }: { large?: boolean }) {
  const [open, setOpen] = useState(0);
  return (
    <div className={`rounded-xl border border-slate-700 bg-slate-900/80 ${large ? "p-5" : "p-3"}`}>
      <div className={`flex items-center gap-1.5 font-extrabold text-slate-200 ${large ? "text-base" : "text-xs"}`}>📢 패치노트</div>
      <div className="mt-2 space-y-1.5">
        {PATCH_NOTES.map((note, index) => (
          <div key={`${note.date}-${note.title}`} className="rounded-lg border border-slate-800 bg-slate-950/60">
            <button
              type="button"
              onClick={() => setOpen(open === index ? -1 : index)}
              className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left"
            >
              <span className={`font-bold text-amber-200 ${large ? "text-sm" : "text-[11px]"}`}>
                {index === 0 && <span className="mr-1 rounded bg-amber-500 px-1 text-[10px] text-slate-950">최신</span>}
                {note.title}
              </span>
              <span className="shrink-0 text-[10px] text-slate-500">{open === index ? "▲" : "▼"}</span>
            </button>
            {open === index && (
              <ul className={`space-y-1 px-2.5 pb-2 leading-relaxed text-slate-300 ${large ? "text-[13px]" : "text-[11px]"}`}>
                {note.items.map((item) => (
                  <li key={item} className="flex gap-1.5"><span className="text-slate-500">·</span><span>{item}</span></li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
