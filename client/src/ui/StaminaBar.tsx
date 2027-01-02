import { useEffect, useState } from "react";
import { STAMINA_MAX, type PlayerView } from "@mystery/shared";
import { eventBus } from "../bridge/EventBus";
import { BASE_PAD } from "./TouchControls";
import { touchScale, useViewport } from "./useViewport";

/**
 * 달리기 스태미너. PC 는 Shift 를 누르는 동안 달리고, 휴대폰은 조이스틱 위 [달리기] 버튼으로 켜고 끈다.
 * 다 쓰면(지침) 가득 찰 때까지 못 달리고 옷이 땀에 젖는다.
 */
export function StaminaBar({ me, touch }: { me: PlayerView; touch: boolean }) {
  const [on, setOn] = useState(false);
  const { w, h } = useViewport();
  const pad = Math.round(BASE_PAD * touchScale(w, h));
  useEffect(() => () => eventBus.emit("ui:runToggle", false), []);
  const pct = Math.max(0, Math.min(100, (me.stamina / STAMINA_MAX) * 100));
  const tired = me.exhausted;
  const barColor = tired ? "bg-rose-500" : pct < 30 ? "bg-amber-400" : "bg-emerald-400";

  if (touch) {
    const size = Math.round(pad * 0.5);
    // 가로: 조이스틱 위 / 세로: 퀵슬롯이 조이스틱 위를 덮으므로 조이스틱 오른쪽 아래
    const portrait = h > w;
    const width = portrait ? Math.round(pad * 0.72) : pad;
    const place = portrait ? { left: 20 + pad + 10, bottom: 20 } : { left: 20, bottom: 20 + pad + 12 };
    return (
      <button
        type="button"
        data-testid="run-toggle"
        onPointerDown={(e) => {
          e.preventDefault();
          const next = !on;
          setOn(next);
          eventBus.emit("ui:runToggle", next);
        }}
        className={`absolute z-20 flex flex-col items-center justify-center rounded-2xl border-2 font-black shadow-xl ${tired ? "border-rose-400 bg-rose-950/80 text-rose-200" : on ? "border-emerald-300 bg-emerald-600/90 text-white" : "border-slate-400/60 bg-slate-900/70 text-slate-200"}`}
        style={{ ...place, width, height: size, touchAction: "none" }}
      >
        <span style={{ fontSize: Math.round(size * (portrait ? 0.24 : 0.3)) }}>{tired ? "지침" : on ? "🏃 달리는 중" : "🏃 달리기"}</span>
        <span className="mt-1 h-1.5 w-4/5 overflow-hidden rounded-full bg-slate-700">
          <span className={`block h-full ${barColor}`} style={{ width: `${pct}%` }} />
        </span>
      </button>
    );
  }
  if (pct >= 100 && !tired) return null;
  return (
    <div data-testid="stamina-bar" className="pointer-events-none absolute bottom-4 left-4 z-20 w-44 rounded-lg bg-slate-950/80 px-2 py-1.5">
      <div className="mb-1 flex justify-between text-[0.6875rem] font-bold">
        <span className={tired ? "text-rose-300" : "text-slate-300"}>{tired ? "지침 · 다 찰 때까지 못 달림" : "스태미너 (Shift 달리기)"}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-700">
        <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
