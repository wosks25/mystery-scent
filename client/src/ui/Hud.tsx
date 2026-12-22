import { LANDMARKS, MAPS, killModeLabel, zoneLabel, type MapId, type PlayerView, type RoomView } from "@mystery/shared";
import { useState } from "react";
import { eventBus } from "../bridge/EventBus";
import { isMuted } from "../game/SoundFx";
import { useNow } from "./GameOverlays";

interface HudProps {
  room: RoomView | null;
  me: PlayerView | null;
  inRoom: boolean;
  onLeave: () => void;
  onProfile: () => void;
  onBlueprint: () => void;
  onBodyStatus: () => void;
  onTogglePanel: () => void;
  onManual: () => void;
  onItemInfo: () => void;
}

export function Hud({ room, me, inRoom, onLeave, onProfile, onBlueprint, onBodyStatus, onTogglePanel, onManual, onItemInfo }: HudProps) {
  const mode = room ? killModeLabel(room.playerKillMode) : killModeLabel("ALLOWED");
  const now = useNow(Boolean(room && room.phase !== "LOBBY"));
  const phaseLabel = !inRoom
    ? "접속 전"
    : room?.phase === "PLAYING"
      ? "진행"
      : room?.phase === "DEDUCTION"
        ? "추리 투표"
        : room?.phase === "RESULT"
          ? "결과"
          : "로비";
  const npcDead = room ? room.npcs.filter((n) => !n.isAlive).length : 0;
  const left = (until: number) => Math.max(0, Math.ceil((until - now) / 1000));
  const noKill = room?.phase === "PLAYING" && room.phaseEndsAt > now ? left(room.phaseEndsAt) : 0;
  const blackout = Boolean(room?.blackout && room.phase !== "LOBBY");
  const place = me ? zoneLabel(me.floor, me.x, me.y) : "";

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-800 bg-slate-950 px-3 py-2">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <span className="text-sm font-extrabold tracking-tight text-amber-300">추리게임: 향수</span>
        <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-300">{phaseLabel}</span>
        {inRoom && room?.roomCode && (
          <span className="rounded-full border border-amber-400/60 bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold tracking-widest text-amber-300">
            {room.roomCode}
          </span>
        )}
        {place && <span className="truncate text-xs font-bold text-sky-200">{place}</span>}
        {room && room.phase !== "LOBBY" && (
          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
            사망 {npcDead + room.players.filter((p) => !p.isAlive).length}/{room.killWinDeaths} · 추리 {room.deductionUsed ? "사용함" : "1회 남음"}
          </span>
        )}
        {noKill > 0 && (
          <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-400">
            첫 살인 제한 {Math.floor(noKill / 60)}:{String(noKill % 60).padStart(2, "0")}
          </span>
        )}
        {blackout && <span className="rounded-full bg-black px-2 py-0.5 text-[11px] font-bold text-yellow-300">정전 중 · {breakerName(room?.mapId)}로 복구</span>}
        {me?.hasBlood && <span className="rounded-full bg-rose-900/80 px-2 py-0.5 text-[11px] font-bold text-rose-200">혈흔</span>}
        {me?.hasMud && <span className="rounded-full bg-amber-900/70 px-2 py-0.5 text-[11px] font-bold text-amber-200">진흙</span>}
        {me?.hasDust && <span className="rounded-full bg-stone-700 px-2 py-0.5 text-[11px] font-bold text-stone-200">먼지</span>}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {inRoom && (
          <button type="button" onClick={onTogglePanel} className="rounded-lg bg-amber-500 px-2 py-1 text-[11px] font-extrabold text-slate-950 lg:hidden">
            가방·채팅
          </button>
        )}
        <span className={`hidden rounded-full border px-2 py-0.5 text-[11px] font-bold sm:inline ${room?.playerKillMode === "FORBIDDEN" ? "border-sky-700 text-sky-300" : "border-rose-800 text-rose-300"}`}>
          {mode}
        </span>
        <SoundToggle />
        <button type="button" onClick={onManual} className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-sky-200">
          설명서 F5
        </button>
        <button type="button" onClick={onBlueprint} className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-sky-200">
          비상도 F6
        </button>
        <button type="button" onClick={onBodyStatus} className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-amber-200">
          몸 상태 F7
        </button>
        <button type="button" onClick={onItemInfo} className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-emerald-200">
          아이템 F8
        </button>
        <button type="button" onClick={onProfile} className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200">
          프로필 Tab
        </button>
        {inRoom && (
          <button type="button" onClick={onLeave} className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-300">
            나가기
          </button>
        )}
      </div>
    </header>
  );
}

function breakerName(mapId: MapId | undefined): string {
  const floors: readonly string[] = MAPS[mapId ?? "MANSION"].floors;
  return LANDMARKS.find((mark) => mark.kind === "breaker" && floors.includes(mark.floor))?.label ?? "차단기";
}

/** 효과음 켜기/끄기. 설정은 이 브라우저에 저장된다. */
function SoundToggle() {
  const [muted, setMuted] = useState(isMuted);
  return (
    <button
      type="button"
      title="효과음 켜기/끄기"
      onClick={() => {
        const next = !muted;
        setMuted(next);
        eventBus.emit("ui:muted", next);
      }}
      className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200"
    >
      {muted ? "🔇 소리 꺼짐" : "🔊 소리"}
    </button>
  );
}
