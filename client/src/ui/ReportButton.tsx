import { useEffect } from "react";
import { VISION_RADIUS, type PlayerView, type RoomView } from "@mystery/shared";
import { eventBus } from "../bridge/EventBus";

/**
 * 신고 버튼: 시야(320px) 안에 아직 신고되지 않은 시체가 보이면 크게 뜬다.
 * 다가가지 않아도(피가 묻지 않게) 누르거나 G 키로 신고할 수 있다. 판정은 서버가 다시 한다.
 */
export function ReportButton({ room, me }: { room: RoomView; me: PlayerView }) {
  const pinned = new Set(room.corpsePins.map((p) => p.id));
  let target: { id: string; name: string; d: number } | null = null;
  if (room.phase === "PLAYING" && me.isAlive) {
    for (const c of room.corpses) {
      if (!c.inSight || c.floor !== me.floor || pinned.has(c.id)) continue;
      const d = Math.hypot(c.x - me.x, c.y - me.y);
      if (d <= VISION_RADIUS && (!target || d < target.d)) target = { id: c.id, name: c.name, d };
    }
  }
  const targetId = target?.id ?? null;

  useEffect(() => {
    if (!targetId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.code !== "KeyG" || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      eventBus.emit("ui:reportCorpse", { corpseId: targetId });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [targetId]);

  if (!target) return null;
  return (
    <button
      type="button"
      data-testid="report-button"
      onClick={() => eventBus.emit("ui:reportCorpse", { corpseId: target.id })}
      className="absolute top-1/3 left-3 max-lg:top-14 z-30 flex animate-pulse flex-col items-center rounded-2xl border-2 border-red-300 bg-red-600 px-4 py-3 text-white shadow-[0_0_24px_rgba(239,68,68,0.8)] hover:animate-none active:scale-95"
    >
      <span className="text-lg font-black leading-tight">🚨 시체 신고</span>
      <span className="text-xs font-bold text-red-100">{target.name} · <span className="max-lg:hidden">[G] </span>다가가지 않아도 됨</span>
    </button>
  );
}
