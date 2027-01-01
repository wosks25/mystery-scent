import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { TUTORIAL_STEPS, type TutorialMessage } from "@mystery/shared";
import { eventBus } from "../bridge/EventBus";
import { BASE_PAD } from "./TouchControls";
import { markTutorialSeen } from "./tutorialSeen";
import { touchScale, useViewport } from "./useViewport";

const PRAISE_MS = 1100;

/** 튜토리얼 목표 카드: 지금 할 일 하나만 보여준다. 실제로 해야 다음으로 넘어간다 (판정은 서버). */
export function TutorialGuide({ guide, touch }: { guide: TutorialMessage; touch: boolean }) {
  const steps = TUTORIAL_STEPS[guide.role];
  const step = steps[guide.index]!;
  const killer = guide.role === "killer";
  const last = useRef(guide.index);
  const [praise, setPraise] = useState(false);
  useEffect(() => {
    const moved = guide.index > last.current;
    last.current = guide.index;
    setPraise(moved);
    if (!moved) return;
    eventBus.emit("sfx", { cue: "PICKUP" });
    const timer = window.setTimeout(() => setPraise(false), PRAISE_MS);
    return () => window.clearTimeout(timer);
  }, [guide.index]);
  // 낮은 휴대폰 화면: 글씨를 키우면 카드가 조이스틱에 닿으므로 닿지 않을 만큼만 줄인다
  const { w, h } = useViewport();
  const card = useRef<HTMLElement>(null);
  const [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const el = card.current;
    const area = el?.parentElement;
    if (!el || !area) return;
    const room = area.clientHeight - el.offsetTop - (touch ? 20 + BASE_PAD * touchScale(w, h) + 6 : 0);
    setFit(Math.min(1, room / el.offsetHeight));
  });
  return (
    <section
      ref={card}
      style={{ transform: `scale(${fit})`, transformOrigin: "0 0" }}
      aria-label="튜토리얼 목표"
      className={`pointer-events-none absolute top-2 left-2 z-20 w-60 rounded-xl border-2 bg-slate-950/90 p-2.5 shadow-2xl lg:top-3 lg:left-3 lg:w-80 lg:p-3 ${praise ? "border-yellow-300" : killer ? "border-rose-600" : "border-emerald-600"}`}
    >
      <div className="flex items-center justify-between text-[11px] font-bold">
        <span className={killer ? "text-rose-300" : "text-emerald-300"}>
          {praise ? "✔ 잘했어요!" : `${killer ? "살인마" : "생존자"} 튜토리얼 ${guide.index + 1}/${steps.length}`}
        </span>
        <button type="button" onClick={() => eventBus.emit("ui:tutorialSkip", null)} className="pointer-events-auto -m-1 p-1 text-slate-400 underline">
          이 단계 건너뛰기
        </button>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-800">
        <div className={`h-full transition-[width] duration-500 ${killer ? "bg-rose-500" : "bg-emerald-500"}`} style={{ width: `${(guide.index / steps.length) * 100}%` }} />
      </div>
      <h2 className="mt-1.5 text-sm font-extrabold text-white lg:text-lg">{step.title}</h2>
      <p className="mt-1 text-xs leading-relaxed font-bold text-yellow-200 lg:text-sm"><Keys text={touch ? step.touch : step.pc} /></p>
      <p className="mt-1 text-[11px] leading-snug text-slate-300 lg:text-xs">{step.why}</p>
      {guide.hint && <p className="mt-1.5 rounded-md bg-rose-950 px-2 py-1 text-[11px] font-bold text-rose-200 lg:text-xs">{guide.hint}</p>}
    </section>
  );
}

/** "[E]" 처럼 대괄호로 감싼 글자를 키 모양으로 바꾼다 */
function Keys({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[[^\]]+\])/).filter(Boolean).map((part, i) => part.startsWith("[")
        ? <kbd key={i} className="mx-0.5 rounded border border-yellow-300 bg-slate-800 px-1.5 font-mono text-white">{part.slice(1, -1)}</kbd>
        : <span key={i}>{part}</span>)}
    </>
  );
}

const REAL_GAME = {
  citizen: "실제 게임에서는 4~10명 중 한 명이 살인마입니다. 역할은 시작 3초 뒤 본인에게만 알려집니다.",
  killer: "실제 게임에서는 5분 안에 첫 살인을 해야 하고, 추리 투표에서 지목당하면 집니다.",
};

/** 완료 창 */
export function TutorialDone({ guide }: { guide: TutorialMessage }) {
  useEffect(() => markTutorialSeen(guide.role), [guide.role]);
  const other = guide.role === "killer" ? "citizen" : "killer";
  return (
    <div className="absolute inset-0 z-[46] flex items-center justify-center bg-slate-950/80 p-4">
      <div role="dialog" aria-label="튜토리얼 완료" className="max-h-full w-full overflow-y-auto overscroll-contain max-w-sm rounded-2xl border-2 border-yellow-400 bg-slate-900 p-5 text-center shadow-2xl">
        <h2 className="text-xl font-black text-yellow-300">{guide.role === "killer" ? "살인마" : "생존자"} 튜토리얼 완료!</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-200">{REAL_GAME[guide.role]}</p>
        <button type="button" onClick={() => eventBus.emit("ui:leave", null)} className="mt-4 w-full rounded-xl bg-amber-500 py-2.5 text-sm font-extrabold text-slate-950">메인 화면으로</button>
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={() => eventBus.emit("ui:tutorial", { role: other })} className="flex-1 rounded-xl bg-slate-800 py-2 text-xs font-bold text-slate-100">{other === "killer" ? "살인마도 해 보기" : "생존자도 해 보기"}</button>
          <button type="button" onClick={() => eventBus.emit("ui:tutorial", { role: guide.role })} className="flex-1 rounded-xl bg-slate-800 py-2 text-xs font-bold text-slate-100">다시 하기</button>
        </div>
      </div>
    </div>
  );
}
