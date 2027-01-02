import type { ClueMessage } from "@mystery/shared";

/** 자동 추리 수첩: 돋보기·시체상태·독판별·몸상태·루미놀·몸수색 결과가 자동 기록된다. */
export function Notebook({ clues }: { clues: ClueMessage[] }) {
  return (
    <section className="rounded-xl border border-slate-700 bg-slate-950 p-2.5">
      <h2 className="mb-1.5 text-sm font-extrabold text-slate-200">추리 수첩 ({clues.length})</h2>
      {clues.length === 0 && <p className="text-xs text-slate-500">조사 도구를 쓰면 결과가 여기에 자동으로 적힙니다.</p>}
      <ul className="max-h-56 space-y-1 overflow-y-auto">
        {[...clues].reverse().map((clue, i) => (
          <li key={`${clue.at}-${i}`} className="rounded bg-slate-900 px-2 py-1.5 text-[0.8125rem] leading-snug text-slate-200">
            <span className="mr-1 font-mono text-[0.6875rem] text-slate-500">{new Date(clue.at).toLocaleTimeString("ko-KR", { minute: "2-digit", second: "2-digit" })}</span>
            {clue.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
