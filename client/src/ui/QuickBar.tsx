import { useEffect, useMemo, useRef, useState } from "react";
import type { IdentityMessage, PlayerView, RoomView } from "@mystery/shared";
import { eventBus, type SelectedActor } from "../bridge/EventBus";
import { serverNow } from "../bridge/serverClock";
import { useNow } from "./GameOverlays";
import { BASE_E } from "./TouchControls";
import { SLOT_GAP, quickLayout } from "./quickLayout";
import { panelWidth, useUiScale } from "./useUiScale";
import { touchScale, useViewport } from "./useViewport";
import { blockedReason, bodyCheckNearby, giveNearby, itemDef, stealNearby, useSlot, type UseContext } from "./itemActions";

/** 퀵슬롯에서 쓰기 */
function quickUse(slot: Parameters<typeof useSlot>[0], ctx: UseContext): void {
  useSlot(slot, ctx);
}

interface QuickBarProps {
  room: RoomView;
  me: PlayerView;
  identity: IdentityMessage | null;
  selected: SelectedActor | null;
  hasRemoteBomb: boolean;
  killReadyAt: number;
  touch: boolean;
  /** 두 칸의 자리를 맞바꾼다 */
  onSwap: (uidA: string, uidB: string) => void;
  /** PC: 지금 E 로 할 수 있는 일 */
  nearbyLabel: string | null;
}

export function quickBarShown(room: RoomView, me: PlayerView): boolean {
  return me.isAlive && (room.phase === "PLAYING" || room.phase === "DEDUCTION");
}

/** 이만큼 움직이면 누르기가 아니라 끌기로 본다 */
const DRAG_START = 10;

/**
 * 퀵슬롯: 화면 아래 가운데 가방 아이템 바.
 * - 숫자키(1~9)나 칸을 눌러 고르고, 고른 칸을 한 번 더 누르거나 Space(모바일은 [사용])로 쓴다.
 * - 칸을 끌어 다른 칸에 놓으면 두 물건의 자리가 바뀐다.
 * - 살해도구는 대상을 클릭하지 않아도 사거리 안 가장 가까운 사람에게 쓴다.
 * - 모두: T 몸상태 확인 (15초마다).
 * - 직업 Q: 정비공 원격 퓨즈(6분) · 학생 전력 질주(45초) · 기자 긴급 속보(판당 1번).
 * - 살인마: F 훔치기(붙어 있는 플레이어 가방에서 무작위 1개), R 넘기기(고른 칸을 붙어 있는 플레이어에게).
 */
/** 직업 Q 능력 이름 (PC 안내줄 / 휴대폰 버튼) */
const JOB_SKILL_NAME: Record<string, string> = { MECHANIC: "원격 퓨즈", STUDENT: "전력 질주", REPORTER: "긴급 속보" };
const JOB_SKILL_SHORT: Record<string, string> = { MECHANIC: "퓨즈", STUDENT: "질주", REPORTER: "속보" };

export function QuickBar({ room, me, identity, selected, hasRemoteBomb, killReadyAt, touch, onSwap, nearbyLabel }: QuickBarProps) {
  const isKiller = identity?.isKiller === true;
  const now = useNow(isKiller && killReadyAt > serverNow());
  const killWait = isKiller ? Math.max(0, Math.ceil((killReadyAt - now) / 1000)) : 0;
  const slots = me.inventory.slice(0, 9);
  const [bodyReadyAt, setBodyReadyAt] = useState(0);
  useEffect(() => eventBus.on("bodyCheckCooldown", ({ until }) => setBodyReadyAt(until)), []);
  const bodyNow = useNow(bodyReadyAt > serverNow());
  const bodyWait = Math.max(0, Math.ceil((bodyReadyAt - bodyNow) / 1000));
  const skillName = me.profileReady ? JOB_SKILL_NAME[me.job] : undefined;
  const [skillReadyAt, setSkillReadyAt] = useState(0);
  useEffect(() => eventBus.on("jobSkillCooldown", ({ until }) => setSkillReadyAt(until)), []);
  // 판이 바뀌면(로비로 돌아가면) 쿨타임 표시를 지운다
  useEffect(() => { if (room.phase === "LOBBY") setSkillReadyAt(0); }, [room.phase]);
  const skillNow = useNow(skillReadyAt > serverNow());
  const skillUsedUp = skillReadyAt < 0;
  const skillWait = skillUsedUp ? 0 : Math.max(0, Math.ceil((skillReadyAt - skillNow) / 1000));
  const skillLabel = skillUsedUp ? "사용함" : skillWait >= 60 ? `${Math.ceil(skillWait / 60)}분` : `${skillWait}초`;
  const skillBusy = skillUsedUp || skillWait > 0;
  const [pickedUid, setPickedUid] = useState<string | null>(null);

  // 고른 칸이 가방에서 사라지면(사용·넘김) 다시 고른다. 살인마는 살해도구를 먼저 고른다.
  const picked = useMemo(() => {
    const current = slots.find((s) => s.uid === pickedUid);
    if (current) return current;
    const weapon = isKiller ? slots.find((s) => itemDef(s)?.category === "MURDER_WEAPON") : undefined;
    return weapon ?? slots[0];
  }, [slots, pickedUid, isKiller]);

  const ctx: UseContext = { room, me, isKiller, selected, hasRemoteBomb, killWait };
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const pickedRef = useRef(picked);
  pickedRef.current = picked;
  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  const pressKey = (uid: string) => {
    const slot = slotsRef.current.find((s) => s.uid === uid);
    if (!slot) return;
    if (pickedRef.current?.uid === uid) quickUse(slot, ctxRef.current);
    else setPickedUid(uid);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const digit = /^Digit([1-9])$/.exec(event.code);
      if (digit) {
        const slot = slotsRef.current[Number(digit[1]) - 1];
        if (slot) {
          event.preventDefault();
          pressKey(slot.uid);
        }
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        if (pickedRef.current) quickUse(pickedRef.current, ctxRef.current);
        return;
      }
      if (event.code === "KeyT") {
        event.preventDefault();
        bodyCheckNearby(ctxRef.current);
        return;
      }
      if (event.code === "KeyQ") {
        const { me: self, room: r } = ctxRef.current;
        if (self.profileReady && JOB_SKILL_NAME[self.job] && r.phase === "PLAYING") {
          event.preventDefault();
          eventBus.emit("ui:jobSkill", null);
        }
        return;
      }
      if (!ctxRef.current.isKiller || ctxRef.current.room.phase !== "PLAYING") return;
      // 한글 입력 상태에서도 동작하도록 code 로 본다
      if (event.code === "KeyF") {
        event.preventDefault();
        stealNearby(ctxRef.current);
      } else if (event.code === "KeyR") {
        event.preventDefault();
        giveNearby(pickedRef.current, ctxRef.current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const press = useRef<{ uid: string; x: number; y: number; wasPicked: boolean; moved: boolean } | null>(null);
  const [drag, setDrag] = useState<{ uid: string; dx: number; dy: number; over: string | null } | null>(null);
  /** 손가락·마우스 아래의 다른 칸 (끄는 칸은 pointer-events 가 꺼져 있어 잡히지 않는다) */
  const slotAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-slot]")?.dataset.slot ?? null;

  const { w, h } = useViewport();
  const userScale = useUiScale();
  if (!quickBarShown(room, me)) return null;

  // ── 모바일 배치: 화면 크기에 맞춰 버튼 크기와 퀵슬롯 위치를 정해 서로 겹치지 않게 한다 ──
  const scale = touchScale(w, h);
  const eSize = Math.round(BASE_E * scale);
  const useSize = Math.round(64 * scale);
  const keySize = Math.round(60 * scale);
  const useRight = 20 + eSize + 8;
  const useBottom = 32 + Math.round((eSize - useSize) / 2);
  const rBottom = 32 + eSize + 8;
  const fBottom = rBottom + keySize + 8;
  // 몸상태(T) 버튼: 살인마는 F 위, 시민은 E 위(R 자리)
  const killerKeysShown = isKiller && room.phase === "PLAYING";
  const tBottom = killerKeysShown ? fBottom + keySize + 8 : rBottom;
  const leftCluster = 20 + Math.round(128 * scale) + 8;
  const rightCluster = useRight + useSize + 8;
  // 넓은 화면(lg 이상)은 오른쪽에 패널이 붙어 게임 영역이 그만큼 좁다
  const areaW = w >= 1024 ? w - panelWidth(w, userScale.ui) : w;
  const between = areaW - 2 * Math.max(leftCluster, rightCluster) - 8;
  const besideKeys = areaW - (20 + eSize + 8) - 8;
  const { size, perRow, raised } = quickLayout({ n: slots.length, touch, areaW, between, besideKeys, h, item: userScale.item });
  const nameSize = Math.max(10, Math.round(size * 0.2));
  const markSize = Math.max(10, Math.round(size * 0.18));
  // 직업 Q 버튼: 몸상태 위
  const showFuseKey = Boolean(skillName) && room.phase === "PLAYING";
  const qBottom = tBottom + keySize + 8;
  const barBottom = raised ? 20 + Math.round(128 * scale) + 12 : 12;
  // 둥근 버튼 안의 글씨는 버튼 크기에 맞춘다 (글씨 크기 설정을 따르면 밖으로 삐져나온다)
  const keyBig = { fontSize: Math.round(keySize * 0.3), lineHeight: 1.2 };
  const keySmall = { fontSize: Math.round(keySize * 0.2), lineHeight: 1.2 };
  const pickedDef = picked ? itemDef(picked) : null;
  const pickedWeapon = pickedDef?.category === "MURDER_WEAPON";
  const showKillerKeys = isKiller && room.phase === "PLAYING";

  return (
    <>
      <div className="pointer-events-none absolute left-0 z-20 flex flex-col items-center gap-1" style={{ bottom: barBottom, width: raised ? besideKeys + 8 : "100%" }}>
        {nearbyLabel && (
          <div className="rounded-lg border border-amber-400/70 bg-slate-950/90 px-3 py-1 text-xs font-semibold text-amber-100">E · {nearbyLabel}</div>
        )}
        {!touch && slots.length > 0 && (
          <div className="rounded-md bg-slate-950/80 px-2 py-0.5 text-[11px] font-bold text-slate-300">
            <Key>1</Key>~<Key>{slots.length}</Key> 고르기 · <Key>Space</Key> 사용 · 끌기 자리 바꿈 · <Key>T</Key> 몸상태{bodyWait > 0 ? ` ${bodyWait}초` : ""}
            {showFuseKey && <> · <Key>Q</Key> {skillName}{skillBusy ? ` ${skillLabel}` : ""}</>}
            {showKillerKeys && (
              <>
                {" "}· <Key tone="rose">F</Key> 훔치기 · <Key tone="rose">R</Key> 고른 물건 넘기기
              </>
            )}
          </div>
        )}
        <div
          className="pointer-events-auto grid rounded-xl border border-slate-700/80 bg-slate-950/85 p-1.5 shadow-xl"
          style={{ gap: SLOT_GAP, gridTemplateColumns: slots.length > 0 ? `repeat(${perRow}, ${size}px)` : undefined }}
        >
          {slots.length === 0 && <div className="px-3 py-2 text-[11px] text-slate-500">가방이 비어 있습니다</div>}
          {slots.map((slot, index) => {
            const def = itemDef(slot);
            if (!def) return null;
            const weapon = def.category === "MURDER_WEAPON";
            const blocked = blockedReason(slot, ctx);
            const isPicked = picked?.uid === slot.uid;
            const cooling = weapon && isKiller && killWait > 0 && !(def.id === "remote_bomb" && hasRemoteBomb);
            return (
              <button
                key={slot.uid}
                type="button"
                data-slot={slot.uid}
                title={blocked ?? def.desc}
                onPointerDown={(event) => {
                  event.preventDefault();
                  if (event.button !== 0) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  press.current = { uid: slot.uid, x: event.clientX, y: event.clientY, wasPicked: isPicked, moved: false };
                  setDrag(null);
                  setPickedUid(slot.uid);
                }}
                onPointerMove={(event) => {
                  const start = press.current;
                  if (start?.uid !== slot.uid) return;
                  const dx = event.clientX - start.x;
                  const dy = event.clientY - start.y;
                  if (!start.moved && Math.hypot(dx, dy) < DRAG_START) return;
                  start.moved = true;
                  setDrag({ uid: slot.uid, dx, dy, over: slotAt(event.clientX, event.clientY) });
                }}
                onPointerUp={(event) => {
                  const start = press.current;
                  press.current = null;
                  setDrag(null);
                  if (start?.uid !== slot.uid) return;
                  if (start.moved) {
                    const other = slotAt(event.clientX, event.clientY);
                    if (other && other !== slot.uid) onSwap(slot.uid, other);
                  } else if (start.wasPicked) quickUse(slot, ctxRef.current);
                }}
                onPointerCancel={() => {
                  press.current = null;
                  setDrag(null);
                }}
                className={`relative flex flex-col items-center justify-center rounded-lg border-2 px-0.5 text-center transition ${
                  isPicked ? "border-amber-300 bg-slate-800 shadow-[0_0_10px_rgba(252,211,77,0.5)]" : weapon ? "border-rose-800 bg-slate-900" : "border-slate-700 bg-slate-900"
                } ${blocked ? "opacity-50" : ""} ${drag?.over === slot.uid && drag.uid !== slot.uid ? "ring-4 ring-sky-400" : ""}`}
                style={{
                  width: size,
                  height: size,
                  touchAction: "none",
                  ...(drag?.uid === slot.uid && { transform: `translate(${drag.dx}px, ${drag.dy}px)`, transition: "none", zIndex: 10, pointerEvents: "none" }),
                }}
              >
                <span className="absolute top-0.5 left-1 font-black text-slate-400" style={{ fontSize: markSize }}>{index + 1}</span>
                {slot.usesLeft >= 0 && <span className="absolute top-0.5 right-1 font-bold text-sky-300" style={{ fontSize: markSize }}>{slot.usesLeft}</span>}
                <span className={`line-clamp-2 leading-tight font-bold ${size < 60 ? "pt-2" : ""} ${weapon ? "text-rose-200" : "text-slate-100"}`} style={{ fontSize: nameSize }}>{def.name}</span>
                {slot.equipped && <span className="text-[9px] font-bold text-sky-300">착용</span>}
                {cooling && (
                  <span className="absolute inset-0 flex items-center justify-center rounded-md bg-slate-950/70 font-mono text-sm font-black text-rose-300">
                    {killWait}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {touch && picked && (
        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            quickUse(picked, ctxRef.current);
          }}
          className={`absolute z-20 flex flex-col items-center justify-center rounded-full border-2 text-white shadow-xl ${
            pickedWeapon ? "border-rose-300 bg-rose-700/90" : "border-sky-300 bg-sky-700/90"
          }`}
          style={{ touchAction: "none", right: useRight, bottom: useBottom, width: useSize, height: useSize }}
        >
          <span className="font-black" style={keyBig}>{pickedWeapon ? "살해" : "사용"}</span>
          <span className="truncate px-1 font-bold" style={{ ...keySmall, maxWidth: useSize - 6 }}>{pickedDef?.name}</span>
        </button>
      )}
      {touch && (
        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            bodyCheckNearby(ctxRef.current);
          }}
          className={`absolute z-20 flex flex-col items-center justify-center rounded-full border-2 shadow-xl ${bodyWait > 0 ? "border-slate-600 bg-slate-900/80 text-slate-500" : "border-emerald-400 bg-slate-900/90 text-emerald-200"}`}
          style={{ touchAction: "none", right: 20 + Math.round((eSize - keySize) / 2), bottom: tBottom, width: keySize, height: keySize }}
        >
          <span className="font-black" style={keyBig}>{bodyWait > 0 ? bodyWait : "T"}</span>
          <span className="font-bold" style={keySmall}>몸상태</span>
        </button>
      )}
      {touch && showFuseKey && (
        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            eventBus.emit("ui:jobSkill", null);
          }}
          className={`absolute z-20 flex flex-col items-center justify-center rounded-full border-2 shadow-xl ${skillBusy ? "border-slate-600 bg-slate-900/80 text-slate-500" : "border-amber-400 bg-slate-900/90 text-amber-200"}`}
          style={{ touchAction: "none", right: 20 + Math.round((eSize - keySize) / 2), bottom: qBottom, width: keySize, height: keySize }}
        >
          <span className="font-black" style={keyBig}>{skillBusy ? skillLabel : "Q"}</span>
          <span className="font-bold" style={keySmall}>{JOB_SKILL_SHORT[me.job] ?? "능력"}</span>
        </button>
      )}
      {touch && showKillerKeys && (
        <>
          <button
            type="button"
            onPointerDown={(event) => {
              event.preventDefault();
              stealNearby(ctxRef.current);
            }}
            className="absolute z-20 flex flex-col items-center justify-center rounded-full border-2 border-rose-400 bg-slate-900/90 text-rose-200 shadow-xl"
            style={{ touchAction: "none", right: 20 + Math.round((eSize - keySize) / 2), bottom: fBottom, width: keySize, height: keySize }}
          >
            <span className="font-black" style={keyBig}>F</span>
            <span className="font-bold" style={keySmall}>훔치기</span>
          </button>
          <button
            type="button"
            onPointerDown={(event) => {
              event.preventDefault();
              giveNearby(picked, ctxRef.current);
            }}
            className="absolute z-20 flex flex-col items-center justify-center rounded-full border-2 border-rose-400 bg-slate-900/90 text-rose-200 shadow-xl"
            style={{ touchAction: "none", right: 20 + Math.round((eSize - keySize) / 2), bottom: rBottom, width: keySize, height: keySize }}
          >
            <span className="font-black" style={keyBig}>R</span>
            <span className="font-bold" style={keySmall}>넘기기</span>
          </button>
        </>
      )}
    </>
  );
}

function Key({ children, tone }: { children: React.ReactNode; tone?: "rose" }) {
  return (
    <kbd className={`mx-0.5 rounded border px-1 font-mono text-[10px] ${tone === "rose" ? "border-rose-500 text-rose-200" : "border-slate-500 text-slate-100"}`}>
      {children}
    </kbd>
  );
}
