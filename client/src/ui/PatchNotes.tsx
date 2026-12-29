import { useState } from "react";

/** 메인 화면 패치노트. 새 업데이트는 맨 위에 추가한다. */
interface PatchNote {
  date: string;
  title: string;
  items: string[];
}

export const PATCH_NOTES: PatchNote[] = [
  {
    date: "2026-12-29",
    title: "은신 조정 · 범인 흔적 · 후추스프레이",
    items: [
      "살인마 은신 시간 2분 → 30초. 은신 중 모습과 발자국은 숨지만 밟아서 묻은 피·자동문 열림·문소리는 그대로 남음",
      "근접 살인 현장 추가 단서: 65% 확률로 범인의 성별·나이대·직업군·옷 색 계열 중 하나가 무기별 흔적 문구로 남고 돋보기로 확인. 총·독·폭탄은 안 남음",
      "새 아이템 후추스프레이: 고른 사람(또는 가장 가까운 사람)을 2.5초 멈춤. 살인마가 뿌리면 0.5초",
      "정비공 능력 변경: 폭탄 해체 → Q로 어디서든 퓨즈 원격 내리기·올리기 (쿨타임 6분)",
    ],
  },
  {
    date: "2026-12-29",
    title: "체크리스트 반영 업데이트",
    items: [
      "시체 신고: 시체를 처음 확인하면 모두의 비상도(F6)에 💀 위치 표시. 신고가 없으면 60초 뒤 자동 공개",
      "폭탄 경고: 폭탄이 있는 방이 빨갛게 깜빡이고 삐삐 소리. 플레이어 살인 금지여도 폭탄은 방 안 사람을 죽임 (설치자 포함)",
      "새 직업: 감식반(발자국 90초, 돋보기·시체상태·루미놀), 정비공(판당 1번 폭탄 해체)",
      "군인은 폭탄·드라이아이스로만 죽음. 플레이어 살인 금지 방에는 군인이 나오지 않음",
      "발자국: 피는 빨강, 흙은 갈색, 젖은 옷은 물 발자국. 피가 묻으면 몸에도 얼룩이 보임",
      "소리 방향 표시: 총성·폭발·비명이 난 쪽을 화살표로 알려 줌 (방장이 로비에서 켜고 끔)",
      "유령 관전: 죽은 뒤 위쪽 [관전] 바로 살아 있는 사람을 따라 보기",
      "속삭임 채팅(🤫), 고정 NPC 증언, 방장 강퇴, 욕설 거르기",
      "원작 규칙: 시민 1명과 살인마만 남으면 살인마 승리, 살인마 포기(첫 살인 전 1번), 독 쿨타임은 사망 순간부터",
    ],
  },
  {
    date: "2026-12-28",
    title: "인원 확대와 시민 할거리",
    items: [
      "최대 10명까지 입장. 인원에 따라 살인마 승리 사망 수가 5~7명",
      "T키(휴대폰 [몸상태])로 누구든 몸상태 확인, 15초 쿨타임",
      "순찰 NPC에게 말을 걸면 최근 지나간 사람을 알려 줌",
      "CCTV실: 관리실 모니터로 각 층 계단·엘리베이터 화면 보기",
      "생존자·살인마 튜토리얼, 메인 화면에서도 언제든 보기",
      "파밍 확률: 살해도구 25% / 보조도구 20% / 추리도구 55%. 의사·경찰은 매 판 포함",
      "씻으면 피·흙·먼지가 한 번에 지워지고 옷이 젖음. 투표 시간 40초",
      "휴대폰: 투표창 스크롤, 앱을 다시 열 때 화면이 확대되는 문제 수정",
    ],
  },
  {
    date: "2026-12-27",
    title: "아이템 정비",
    items: [
      "감시카메라·응고제·녹음테이프 추가",
      "총은 거리가 멀수록 빗나가기 쉬움, 빗나가도 총성이 들림",
      "훔치기·건네주기 쿨타임 2분 공유, 정전 때 시야가 아주 좁아짐",
      "살인이 일어나면 모든 화면에 경고 문구, 추리대 투표에 닉네임 함께 표시",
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
              <span className="shrink-0 text-[10px] text-slate-500">{note.date.slice(5).replace("-", ".")} {open === index ? "▲" : "▼"}</span>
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
