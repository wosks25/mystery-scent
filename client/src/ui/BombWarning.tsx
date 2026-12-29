import { useEffect, useState } from "react";
import { FLOOR_LABEL, type BombRoomView, type FloorId } from "@mystery/shared";
import { eventBus } from "../bridge/EventBus";
import { isMuted, loadVolume } from "../game/SoundFx";

let audio: AudioContext | null = null;

/** 삐 소리 한 번: 효과음 파일 없이 브라우저에서 바로 만든다. 음량 설정·음소거를 따른다. */
function beep(loud: boolean): void {
  if (isMuted()) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "square";
    osc.frequency.value = 1760;
    const peak = (loud ? 0.16 : 0.05) * loadVolume();
    const t = audio.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.01);
    gain.gain.setValueAtTime(peak, t + 0.09);
    gain.gain.linearRampToValueAtTime(0, t + 0.11);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  } catch {
    // 오디오를 못 쓰는 환경이면 화면 경고만
  }
}

interface Props {
  bombRooms: BombRoomView[];
  me: { floor: FloorId; x: number; y: number; isAlive: boolean } | null;
  active: boolean;
  /** 정비공이고 아직 해체를 안 썼으면 버튼을 보인다 (서버가 다시 확인) */
  canDefuse: boolean;
}

/**
 * 폭탄 방 경고: 그 방 안에 있으면 화면 가장자리가 빨갛게 깜빡이고 빠르게 삐삐 울린다.
 * 같은 층이면 작은 경고와 느린 삐 소리, 다른 층이면 위쪽에 글씨만 보인다.
 */
export function BombWarning({ bombRooms, me, active, canDefuse }: Props) {
  const [now, setNow] = useState(Date.now());
  const rooms = active && me?.isAlive ? bombRooms : [];
  const inside = me ? rooms.find((b) => b.floor === me.floor && me.x >= b.x && me.x <= b.x + b.w && me.y >= b.y && me.y <= b.y + b.h) : undefined;
  const sameFloor = me ? rooms.filter((b) => b.floor === me.floor && b !== inside) : [];

  useEffect(() => {
    if (rooms.length === 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [rooms.length]);

  // 삐삐: 방 안이면 0.25초마다 크게, 같은 층이면 1초마다 작게
  useEffect(() => {
    if (!inside && sameFloor.length === 0) return;
    const loud = Boolean(inside);
    beep(loud);
    const timer = window.setInterval(() => beep(loud), loud ? 260 : 1000);
    return () => window.clearInterval(timer);
  }, [Boolean(inside), sameFloor.length]);

  if (rooms.length === 0) return null;
  const secs = (b: BombRoomView) => (b.detonateAt > 0 ? `${Math.max(0, Math.ceil((b.detonateAt - now) / 1000))}초 뒤 폭발` : "언제 터질지 모름");
  return (
    <>
      {inside && (
        <div className="pointer-events-none absolute inset-0 z-[25] animate-pulse" style={{ boxShadow: "inset 0 0 120px 40px rgba(255,20,50,0.75)" }} />
      )}
      <div className="pointer-events-none absolute inset-x-0 top-24 z-[26] flex flex-col items-center gap-1 px-3 lg:right-[340px]">
        {inside && (
          <div className="animate-pulse rounded-xl border-2 border-rose-400 bg-rose-700/90 px-4 py-2 text-center text-base font-black text-white shadow-2xl sm:text-xl">
            ⚠ 이 방에 폭탄이 있습니다! 빨리 나가세요 ({secs(inside)})
          </div>
        )}
        {inside && canDefuse && (
          <button type="button" onClick={() => eventBus.emit("ui:defuse", null)} className="pointer-events-auto rounded-lg border-2 border-amber-300 bg-amber-500 px-4 py-2 text-sm font-black text-slate-950 shadow-xl">
            🔧 폭탄 해체 (정비공, 판당 1번)
          </button>
        )}
        {rooms
          .filter((b) => b !== inside)
          .map((b) => (
            <div key={b.id} className="rounded-lg border border-rose-700 bg-slate-950/85 px-3 py-1 text-xs font-bold text-rose-200">
              ⚠ {FLOOR_LABEL[b.floor]} {b.room}에 폭탄 · {secs(b)}
            </div>
          ))}
      </div>
    </>
  );
}
