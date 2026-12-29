import { useEffect, useState } from "react";
import { FLOOR_LABEL, type RoomView } from "@mystery/shared";
import { eventBus } from "../bridge/EventBus";

interface SpectateBarProps {
  room: RoomView | null;
  sessionId: string | null;
}

/** 유령 관전: 죽은 뒤 살아 있는 플레이어를 골라 그 사람 화면(층·위치)을 따라 본다. */
export function SpectateBar({ room, sessionId }: SpectateBarProps) {
  const [target, setTarget] = useState<string | null>(null);
  const me = room?.players.find((p) => p.sessionId === sessionId);
  const active = Boolean(me && !me.isAlive && room && (room.phase === "PLAYING" || room.phase === "DEDUCTION"));
  const alive = active && room ? room.players.filter((p) => p.isAlive) : [];
  const current = alive.find((p) => p.sessionId === target);

  useEffect(() => {
    const next = active && current ? current.sessionId : null;
    if (!next && target) setTarget(null);
    eventBus.emit("ui:spectate", { targetId: next });
  }, [active, current?.sessionId]);

  if (!active || alive.length === 0) return null;
  const step = (dir: number) => {
    const index = current ? alive.indexOf(current) : -1;
    const next = alive[(index + dir + alive.length) % alive.length];
    setTarget(next.sessionId);
  };
  return (
    <div className="pointer-events-auto absolute left-1/2 top-12 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-violet-700 bg-slate-950/85 px-2 py-1 text-[11px] text-violet-100">
      <span className="font-bold text-violet-300">👻 관전</span>
      <button type="button" onClick={() => step(-1)} className="rounded bg-violet-900 px-1.5">◀</button>
      <span className="min-w-[7rem] text-center">
        {current ? `${current.nickname}${current.characterName ? ` · ${current.characterName}` : ""} (${FLOOR_LABEL[current.floor] ?? current.floor})` : "내 유령 시점"}
      </span>
      <button type="button" onClick={() => step(1)} className="rounded bg-violet-900 px-1.5">▶</button>
      {current && <button type="button" onClick={() => setTarget(null)} className="rounded bg-slate-800 px-1.5">내 시점</button>}
    </div>
  );
}
