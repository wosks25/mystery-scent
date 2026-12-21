import { useEffect, useRef, useState } from "react";
import { eventBus, type NearbyTarget } from "../bridge/EventBus";

const PAD = 128;
const KNOB = 52;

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
        className="absolute bottom-5 left-5 z-20 rounded-full border-2 border-slate-400/40 bg-slate-900/40"
        style={{ width: PAD, height: PAD, touchAction: "none" }}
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
        className="absolute right-5 bottom-8 z-20 flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-amber-300/80 bg-amber-500/80 text-slate-950 shadow-xl disabled:border-slate-600 disabled:bg-slate-800/60 disabled:text-slate-500"
        style={{ touchAction: "none" }}
      >
        <span className="text-xl font-black">E</span>
        <span className="max-w-[72px] truncate px-1 text-[9px] font-bold">{nearby ? nearby.label : "상호작용"}</span>
      </button>
    </>
  );
}
