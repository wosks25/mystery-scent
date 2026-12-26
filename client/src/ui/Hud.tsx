import { LANDMARKS, MAPS, killModeLabel, zoneLabel, type MapId, type PlayerView, type RoomView } from "@mystery/shared";
import { useCallback, useEffect, useState } from "react";
import { eventBus } from "../bridge/EventBus";
import { isMuted, loadVolume } from "../game/SoundFx";
import { useNow } from "./GameOverlays";
import { copyText, inviteLink } from "../net/endpoint";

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
        {inRoom && room?.roomCode && <InviteButton code={room.roomCode} />}
        {place && <span className="truncate text-xs font-bold text-sky-200">{place}</span>}
        {room && room.phase !== "LOBBY" && (
          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
            사망 {room.deathCount}/{room.killWinDeaths} · 추리 {room.deductionUsed ? "사용함" : "1회 남음"}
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
          아이템 Tab
        </button>
        <button type="button" onClick={onProfile} className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200">
          프로필 F8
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

/** 소리 설정: 누르면 음량 조절 창이 열린다. 설정은 이 브라우저에 저장된다. */
function SoundToggle() {
  const [muted, setMuted] = useState(isMuted);
  const [volume, setVolume] = useState(loadVolume);
  const [open, setOpen] = useState(false);
  const percent = Math.round(volume * 100);
  const icon = muted || percent === 0 ? "🔇" : percent < 40 ? "🔈" : "🔊";
  return (
    <div className="relative">
      <button
        type="button"
        title="소리 설정"
        onClick={() => setOpen((v) => !v)}
        className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200"
      >
        {icon} {muted ? "소리 꺼짐" : `소리 ${percent}%`}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onPointerDown={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-50 mt-1 w-56 rounded-xl border border-slate-700 bg-slate-900 p-3 shadow-xl">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
              <span>전체 음량</span>
              <span className="tabular-nums text-sky-300">{percent}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={percent}
              disabled={muted}
              onChange={(event) => {
                const next = Number(event.target.value) / 100;
                setVolume(next);
                eventBus.emit("ui:volume", next);
              }}
              className="mt-2 w-full accent-sky-400 disabled:opacity-40"
            />
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px] font-bold text-slate-300">
              <input
                type="checkbox"
                checked={muted}
                onChange={(event) => {
                  setMuted(event.target.checked);
                  eventBus.emit("ui:muted", event.target.checked);
                }}
                className="accent-rose-400"
              />
              소리 끄기
            </label>
          </div>
        </>
      )}
    </div>
  );
}

/** 초대 링크 복사 (버튼 또는 F9). 링크로 들어온 친구는 방 코드가 미리 채워진다. */
function InviteButton({ code }: { code: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = useCallback(async () => {
    const link = inviteLink(code);
    const ok = await copyText(link);
    if (!ok) window.prompt("아래 초대 링크를 복사해 친구에게 보내세요.", link);
    setState(ok ? "copied" : "failed");
    window.setTimeout(() => setState("idle"), 2000);
  }, [code]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "F9") return;
      event.preventDefault();
      void copy();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [copy]);
  return (
    <button
      type="button"
      title="친구에게 보낼 초대 링크를 복사합니다"
      onClick={() => void copy()}
      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${state === "copied" ? "bg-emerald-700 text-white" : "bg-indigo-700 text-white hover:bg-indigo-600"}`}
    >
      {state === "copied" ? "✓ 링크 복사됨" : "🔗 초대 링크 F9"}
    </button>
  );
}
