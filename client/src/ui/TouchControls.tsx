import { useEffect, useRef, useState } from "react";
import { eventBus, type NearbyTarget } from "../bridge/EventBus";

import { touchScale, useViewport } from "./useViewport";

/** 조이스틱 지름 (배율 1 기준) */
export const BASE_PAD = 128;
const BASE_KNOB = 52;
/** E 버튼 지름 (배율 1 기준). QuickBar 가 이 값으로 옆 버튼 자리를 잡는다. */
export const BASE_E = 80;

/** 터치 기기 여부 (마우스가 없는 화면) */
export function useTouchDevice(): boolean {
  const [touch, setTouch] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const on = () => setTouch(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return touch;
}

/** 모바일 가상 조이스틱 + 상호작용 버튼 */
export function TouchControls({ nearby }: { nearby: NearbyTarget | null }) {
  const { w, h } = useViewport();
  const scale = touchScale(w, h);
  const PAD = Math.round(BASE_PAD * scale);
  const KNOB = Math.round(BASE_KNOB * scale);
  const E = Math.round(BASE_E * scale);
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const pointerId = useRef<number | null>(null);

  const update = (clientX: number, clientY: number) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const max = (PAD - KNOB) / 2;
    let dx = clientX - (rect.left + rect.width / 2);
    let dy = clientY - (rect.top + rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    setKnob({ x: dx, y: dy });
    // 가장자리 20% 는 데드존 없이 최고 속도, 중앙 15% 는 정지
    const mag = Math.min(1, len / max);
    const scale = mag < 0.15 ? 0 : Math.min(1, mag / 0.8);
    const nx = len > 0 ? (dx / Math.hypot(dx, dy)) * scale : 0;
    const ny = len > 0 ? (dy / Math.hypot(dx, dy)) * scale : 0;
    eventBus.emit("ui:joystick", { x: Math.round(nx * 100) / 100, y: Math.round(ny * 100) / 100 });
  };

  const release = () => {
    pointerId.current = null;
    setKnob({ x: 0, y: 0 });
    eventBus.emit("ui:joystick", { x: 0, y: 0 });
  };

  useEffect(() => release, []);

  return (
    <>
      <div
        ref={padRef}
        aria-label="조이스틱"
        className="absolute z-20 rounded-full border-2 border-slate-400/40 bg-slate-900/40"
        style={{ left: 20, bottom: 20, width: PAD, height: PAD, touchAction: "none" }}
        onPointerDown={(e) => {
          pointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          update(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerId.current === e.pointerId) update(e.clientX, e.clientY);
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <div
          className="pointer-events-none absolute rounded-full bg-slate-200/70 shadow-lg"
          style={{
            width: KNOB,
            height: KNOB,
            left: (PAD - KNOB) / 2 - 2 + knob.x,
            top: (PAD - KNOB) / 2 - 2 + knob.y,
          }}
        />
      </div>
      <button
        type="button"
        disabled={!nearby}
        onPointerDown={(e) => {
          e.preventDefault();
          eventBus.emit("ui:interact", null);
        }}
        className="absolute z-20 flex flex-col items-center justify-center rounded-full border-2 border-amber-300/80 bg-amber-500/80 text-slate-950 shadow-xl disabled:border-slate-600 disabled:bg-slate-800/60 disabled:text-slate-500"
        style={{ touchAction: "none", right: 20, bottom: 32, width: E, height: E }}
      >
        <span className="font-black" style={{ fontSize: Math.round(E * 0.26), lineHeight: 1.2 }}>E</span>
        <span className="truncate px-1 font-bold" style={{ fontSize: Math.round(E * 0.15), lineHeight: 1.2, maxWidth: E - 8 }}>{nearby ? nearby.label : "상호작용"}</span>
      </button>
    </>
  );
}
