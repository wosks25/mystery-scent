import { useEffect, useRef, useState } from "react";

const SHOW_MS = 3600;

/**
 * 사망 수가 늘어나는 순간 모든 플레이어 화면 가운데 위쪽에 경고를 크게 띄운다.
 * 클릭을 막지 않고(pointer-events-none) 배경 없이 반투명 글자만 보여 플레이를 가리지 않는다.
 */
/** low: 튜토리얼 목표 카드와 겹치지 않게 아래쪽에 띄운다 */
export function MurderAlert({ deathCount, phase, low = false }: { deathCount: number; phase: string; low?: boolean }) {
  const prev = useRef<number | null>(null);
  const [shownAt, setShownAt] = useState(0);

  useEffect(() => {
    const before = prev.current;
    prev.current = deathCount;
    // 처음 받은 값(중간 입장 등)이나 로비 리셋은 무시한다
    if (before === null || phase === "LOBBY") return;
    if (deathCount > before) setShownAt(Date.now());
  }, [deathCount, phase]);

  useEffect(() => {
    if (!shownAt) return;
    const timer = window.setTimeout(() => setShownAt(0), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [shownAt]);

  if (!shownAt) return null;
  return (
    <div
      key={shownAt}
      className={`murder-alert pointer-events-none absolute inset-x-0 ${low ? "top-[62%]" : "top-[22%]"} z-30 lg:right-[var(--panel-w)] flex flex-col items-center px-4 text-center select-none`}
      role="alert"
    >
      <div className="text-2xl font-black tracking-wide text-red-500 sm:text-4xl lg:text-5xl" style={{ textShadow: "0 0 18px rgba(0,0,0,0.95), 0 2px 4px rgba(0,0,0,0.9)" }}>
        어딘가에서 살인이 발생하였습니다
      </div>
      <div className="mt-2 h-[2px] w-48 bg-gradient-to-r from-transparent via-red-500/80 to-transparent sm:w-80" />
    </div>
  );
}
