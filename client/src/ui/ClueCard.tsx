import { useEffect, useState } from "react";
import type { ClueMessage } from "@mystery/shared";
import { eventBus } from "../bridge/EventBus";

/** 크게 띄울 조사 결과. 그 밖의 기록(전자팔찌·몸수색 등)은 수첩에만 적힌다. */
export const BIG_TAGS = ["돋보기", "시체상태", "독판별", "루미놀"];

export function tagOf(text: string): string | null {
  const m = /^\[([^\]]+)\]/.exec(text);
  return m && BIG_TAGS.includes(m[1]!) ? m[1]! : null;
}

/** 조사 결과 카드: 화면 위쪽에 큰 글씨로, 길이에 맞춰 8~25초 보여 준다. 누르면 닫힌다. */
export function ClueCard() {
  const [clue, setClue] = useState<ClueMessage | null>(null);

  useEffect(() => eventBus.on("clue", (next) => {
    if (!next.silent && tagOf(next.text)) setClue(next);
  }), []);

  useEffect(() => {
    if (!clue) return;
    const ms = Math.min(25_000, Math.max(8_000, clue.text.length * 90));
    const timer = window.setTimeout(() => setClue(null), ms);
    return () => window.clearTimeout(timer);
  }, [clue]);

  if (!clue) return null;
  const tag = tagOf(clue.text) ?? "";
  // "[돋보기] 205호 작가: 문장. 문장." → 제목과 문장 줄로 나눈다
  const body = clue.text.replace(/^\[[^\]]+\]\s*/, "");
  const colon = body.indexOf(": ");
  const who = colon > 0 ? body.slice(0, colon) : "";
  const rest = colon > 0 ? body.slice(colon + 2) : body;
  const lines = rest.split(/(?<=\.)\s+/).filter(Boolean);

  return (
    <button
      type="button"
      data-testid="clue-card"
      onClick={() => setClue(null)}
      className="absolute top-14 lg:top-20 left-1/2 z-40 w-[min(38rem,92vw)] -translate-x-1/2 rounded-xl border-2 border-sky-400/80 bg-slate-950/95 px-4 py-3 text-left [@media(max-height:500px)]:py-2 shadow-2xl"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-base font-extrabold text-sky-300">🔎 {tag}{who && <span className="ml-1.5 text-slate-200">· {who}</span>}</span>
        <span className="text-xs text-slate-400">눌러서 닫기 · 수첩에 기록됨</span>
      </div>
      <ul className="max-h-[55vh] space-y-1 [@media(max-height:500px)]:space-y-0.5 overflow-y-auto">
        {lines.map((line, i) => (
          <li key={i} className={`text-base leading-relaxed sm:text-lg [@media(max-height:500px)]:text-[0.95rem] [@media(max-height:500px)]:leading-snug ${line.startsWith("[") ? "font-bold text-amber-200" : "text-slate-50"}`}>{line}</li>
        ))}
      </ul>
    </button>
  );
}
