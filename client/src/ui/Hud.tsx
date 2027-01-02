import { loadGraphicsQuality, saveGraphicsQuality } from "../bridge/graphicsPref";
import { LANDMARKS, MAPS, killModeLabel, zoneLabel, type MapId, type PlayerView, type RoomView } from "@mystery/shared";
import { useCallback, useEffect, useState } from "react";
import { eventBus } from "../bridge/EventBus";
import { isMuted, loadStepVolume, loadVolume } from "../game/SoundFx";
import { useNow } from "./GameOverlays";
import { copyText, inviteLink } from "../net/endpoint";
import { ITEM_STEPS, STEP_NAMES, UI_STEPS, setUiScale } from "../bridge/uiScalePref";
import { useUiScale } from "./useUiScale";
import { isCompact, useViewport } from "./useViewport";

interface HudProps {
  room: RoomView | null;
  me: PlayerView | null;
  inRoom: boolean;
  /** 튜토리얼 연습방: 방 코드·초대를 숨긴다 */
  practice: boolean;
  onLeave: () => void;
  onProfile: () => void;
  onBlueprint: () => void;
  onBodyStatus: () => void;
  onTogglePanel: () => void;
  onManual: () => void;
  onItemInfo: () => void;
}

export function Hud({ room, me, inRoom, practice, onLeave, onProfile, onBlueprint, onBodyStatus, onTogglePanel, onManual, onItemInfo }: HudProps) {
  const mode = room ? killModeLabel(room.playerKillMode) : killModeLabel("FORBIDDEN");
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

  const { w } = useViewport();
  const { ui } = useUiScale();
  const compact = isCompact(w / ui);
  const [menuOpen, setMenuOpen] = useState(false);
  const shortMode = room?.playerKillMode === "ALLOWED" ? "살인 가능" : "살인 금지";
  const modeTone = room?.playerKillMode === "ALLOWED" ? "border-rose-800 text-rose-300" : "border-sky-700 text-sky-300";

  const status = (
    <>
      <span className="shrink-0 rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-300">{phaseLabel}</span>
      {inRoom && !practice && room?.roomCode && (
        <span className="shrink-0 rounded-full border border-amber-400/60 bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold tracking-widest text-amber-300">
          {room.roomCode}
        </span>
      )}
      {inRoom && !practice && room?.roomCode && <InviteButton code={room.roomCode} compact={compact} />}
      {place && <span className="shrink-0 truncate text-xs font-bold text-sky-200">{place}</span>}
      {room && room.phase !== "LOBBY" && (
        <span className="shrink-0 rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
          사망 {room.deathCount}/{room.killWinDeaths}{compact ? "" : ` · 추리 ${room.deductionUsed ? "사용함" : "1회 남음"}`}
        </span>
      )}
      {noKill > 0 && (
        <span className="shrink-0 rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-400">
          {compact ? "첫 살인 " : "첫 살인 제한 "}{Math.floor(noKill / 60)}:{String(noKill % 60).padStart(2, "0")}
        </span>
      )}
      {blackout && <span className="shrink-0 rounded-full bg-black px-2 py-0.5 text-[11px] font-bold text-yellow-300">정전{compact ? "" : ` 중 · ${breakerName(room?.mapId)}로 복구`}</span>}
      {me?.hasBlood && <span className="shrink-0 rounded-full bg-rose-900/80 px-2 py-0.5 text-[11px] font-bold text-rose-200">혈흔</span>}
      {me?.hasMud && <span className="shrink-0 rounded-full bg-amber-900/70 px-2 py-0.5 text-[11px] font-bold text-amber-200">진흙</span>}
      {me?.hasDust && <span className="shrink-0 rounded-full bg-stone-700 px-2 py-0.5 text-[11px] font-bold text-stone-200">먼지</span>}
    </>
  );

  const menuItems: Array<[string, string, () => void]> = [
    ["설명서", "F5", onManual],
    ["비상도", "F6", onBlueprint],
    ["몸 상태", "F7", onBodyStatus],
    ["아이템", "Tab", onItemInfo],
    ["프로필", "F8", onProfile],
  ];

  if (compact) {
    // 좁은 화면: 한 줄. 상태 칩은 가로로 밀어서 보고, 메뉴 버튼들은 ☰ 안에 넣는다.
    return (
      // 열린 창(z-30 이상)보다 뒤, 가방 서랍(z-[27])보다 앞
      <header className="relative z-[28] flex items-center gap-1.5 border-b border-slate-800 bg-slate-950 px-2 py-1.5">
        <span className="shrink-0 text-sm font-extrabold tracking-tight text-amber-300">향수</span>
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto whitespace-nowrap [scrollbar-width:none]">{status}</div>
        {inRoom && (
          <button type="button" onClick={onTogglePanel} className="shrink-0 rounded-lg bg-amber-500 px-2 py-1 text-[11px] font-extrabold text-slate-950 lg:hidden">
            가방·채팅
          </button>
        )}
        <SettingsToggle compact />
        <button
          type="button"
          aria-label="메뉴"
          onClick={() => setMenuOpen((v) => !v)}
          className={`shrink-0 rounded-lg px-2.5 py-1 text-sm font-black ${menuOpen ? "bg-sky-700 text-white" : "bg-slate-800 text-slate-200"}`}
        >
          ☰
        </button>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-40" onPointerDown={() => setMenuOpen(false)} />
            <div className="absolute top-full right-2 z-50 mt-1 grid w-60 grid-cols-2 gap-1.5 rounded-xl border border-slate-700 bg-slate-900 p-2 shadow-2xl">
              <div className={`col-span-2 rounded-lg border px-2 py-1 text-center text-[11px] font-bold ${modeTone}`}>{mode}</div>
              {menuItems.map(([label, key, run]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    run();
                  }}
                  className="rounded-lg bg-slate-800 px-2 py-2 text-xs font-bold text-slate-100"
                >
                  {label} <span className="text-[10px] text-slate-500">{key}</span>
                </button>
              ))}
              {inRoom && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onLeave();
                  }}
                  className="rounded-lg bg-rose-900/80 px-2 py-2 text-xs font-bold text-rose-100"
                >
                  나가기
                </button>
              )}
            </div>
          </>
        )}
      </header>
    );
  }

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-800 bg-slate-950 px-3 py-2">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <span className="text-sm font-extrabold tracking-tight text-amber-300">추리게임: 향수</span>
        {status}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {inRoom && (
          <button type="button" onClick={onTogglePanel} className="rounded-lg bg-amber-500 px-2 py-1 text-[11px] font-extrabold text-slate-950 lg:hidden">
            가방·채팅
          </button>
        )}
        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${modeTone}`} title={mode}>
          {w < 1400 ? shortMode : mode}
        </span>
        <SettingsToggle />
        {menuItems.map(([label, key, run]) => (
          <button key={label} type="button" onClick={run} className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-sky-200">
            {label} {key}
          </button>
        ))}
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

/** 크기 고르기 한 줄 (보통 · 크게 · 더 크게 · 최대) */
function SizePicker({ label, steps, value, onPick }: { label: string; steps: readonly number[]; value: number; onPick: (next: number) => void }) {
  return (
    <div role="group" aria-label={label} className="mt-2">
      <div className="text-[11px] font-bold text-slate-300">{label}</div>
      <div className="mt-1 grid grid-cols-4 gap-1">
        {steps.map((step, i) => (
          <button
            key={step}
            type="button"
            aria-pressed={step === value}
            onClick={() => onPick(step)}
            className={`rounded-md py-1.5 text-[11px] font-bold whitespace-nowrap ${step === value ? "bg-amber-500 text-slate-950" : "bg-slate-800 text-slate-200"}`}
          >
            {STEP_NAMES[i]}
          </button>
        ))}
      </div>
    </div>
  );
}

/** 설정: 누르면 글씨·아이템 크기, 음량, 그래픽 효과 창이 열린다. 설정은 이 브라우저에 저장된다. */
function SettingsToggle({ compact = false }: { compact?: boolean }) {
  const [graphics, setGraphics] = useState(loadGraphicsQuality);
  const [muted, setMuted] = useState(isMuted);
  const [volume, setVolume] = useState(loadVolume);
  const [stepVolume, setStepVolume] = useState(loadStepVolume);
  const [open, setOpen] = useState(false);
  const size = useUiScale();
  const percent = Math.round(volume * 100);
  const icon = muted || percent === 0 ? "🔇" : percent < 40 ? "🔈" : "🔊";
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        title="크기·소리·그래픽 설정"
        aria-label="설정"
        onClick={() => setOpen((v) => !v)}
        className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200"
      >
        {compact ? "⚙" : `⚙ 설정 ${icon}`}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onPointerDown={() => setOpen(false)} />
          <div className={`${compact ? "fixed top-12 right-2" : "absolute top-full right-0 mt-1"} z-50 max-h-[75vh] w-64 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-3 shadow-xl`}>
            <SizePicker label="글씨·메뉴 크기" steps={UI_STEPS} value={size.ui} onPick={(next) => setUiScale({ ...size, ui: next })} />
            <SizePicker label="아이템 칸 크기" steps={ITEM_STEPS} value={size.item} onPick={(next) => setUiScale({ ...size, item: next })} />
            <div className="mt-3 flex items-center justify-between border-t border-slate-700 pt-2 text-[11px] font-bold text-slate-300">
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
            <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-slate-300">
              <span>발소리 크기</span>
              <span className="tabular-nums text-sky-300">{Math.round(stepVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={10}
              value={Math.round(stepVolume * 100)}
              disabled={muted}
              aria-label="발소리 크기"
              onChange={(event) => {
                const next = Number(event.target.value) / 100;
                setStepVolume(next);
                eventBus.emit("ui:stepVolume", next);
              }}
              className="mt-1 w-full accent-sky-400 disabled:opacity-40"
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
            <div className="mt-3 border-t border-slate-700 pt-2">
              <label className="flex cursor-pointer items-start gap-2 text-[11px] font-bold text-slate-300">
                <input
                  type="checkbox"
                  checked={graphics === "high"}
                  onChange={(event) => {
                    const next = event.target.checked ? "high" : "low";
                    setGraphics(next);
                    saveGraphicsQuality(next);
                    eventBus.emit("graphics:setQuality", next);
                  }}
                  className="mt-0.5 accent-amber-400"
                />
                <span>
                  고급 그래픽 효과 (조명·필터·파티클)
                  <span className="block text-[10px] font-normal text-slate-500">휴대폰이 느리면 끄세요.</span>
                </span>
              </label>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** 초대 링크 복사 (버튼 또는 F9). 링크로 들어온 친구는 방 코드가 미리 채워진다. */
function InviteButton({ code, compact = false }: { code: string; compact?: boolean }) {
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
      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${state === "copied" ? "bg-emerald-700 text-white" : "bg-indigo-700 text-white hover:bg-indigo-600"}`}
    >
      {state === "copied" ? (compact ? "✓ 복사됨" : "✓ 링크 복사됨") : compact ? "🔗 초대" : "🔗 초대 링크 F9"}
    </button>
  );
}
