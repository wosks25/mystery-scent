import { useEffect, useMemo, useRef, useState } from "react";
import type { IdentityMessage, PlayerView, RoomView } from "@mystery/shared";
import { eventBus, type SelectedActor } from "../bridge/EventBus";
import { useNow } from "./GameOverlays";
import { blockedReason, giveNearby, itemDef, stealNearby, useSlot, type UseContext } from "./itemActions";

/** 퀵슬롯에서 쓰기. 쓰레기봉투처럼 따로 골라야 하는 것은 가방 창으로 안내한다. */
function quickUse(slot: Parameters<typeof useSlot>[0], ctx: UseContext): void {
  if (!useSlot(slot, ctx)) eventBus.emit("notice", { text: "쓰레기봉투는 가방 창에서 없앨 물건을 골라 쓰세요." });
}

interface QuickBarProps {
  room: RoomView;
  me: PlayerView;
  identity: IdentityMessage | null;
  selected: SelectedActor | null;
  hasRemoteBomb: boolean;
  killReadyAt: number;
  touch: boolean;
}

/**
 * 퀵슬롯: 화면 아래 가운데 가방 아이템 바.
 * - 숫자키(1~9)나 칸을 눌러 고르고, 고른 칸을 한 번 더 누르거나 Space(모바일은 [사용])로 쓴다.
 * - 살해도구는 대상을 클릭하지 않아도 사거리 안 가장 가까운 사람에게 쓴다.
 * - 살인마: F 훔치기(붙어 있는 플레이어 가방에서 무작위 1개), R 넘기기(고른 칸을 붙어 있는 플레이어에게).
 */
export function QuickBar({ room, me, identity, selected, hasRemoteBomb, killReadyAt, touch }: QuickBarProps) {
  const isKiller = identity?.isKiller === true;
  const now = useNow(isKiller && killReadyAt > Date.now());
  const killWait = isKiller ? Math.max(0, Math.ceil((killReadyAt - now) / 1000)) : 0;
  const slots = me.inventory.slice(0, 9);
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

  const press = (uid: string) => {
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
          press(slot.uid);
        }
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        if (pickedRef.current) quickUse(pickedRef.current, ctxRef.current);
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

  if (!me.isAlive || (room.phase !== "PLAYING" && room.phase !== "DEDUCTION")) return null;

  const size = touch ? (slots.length > 6 ? 52 : 60) : 56;
  const pickedDef = picked ? itemDef(picked) : null;
  const pickedWeapon = pickedDef?.category === "MURDER_WEAPON";
  const showKillerKeys = isKiller && room.phase === "PLAYING";

  return (
    <>
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1">
        {!touch && slots.length > 0 && (
          <div className="rounded-md bg-slate-950/80 px-2 py-0.5 text-[11px] font-bold text-slate-300">
            <Key>1</Key>~<Key>{slots.length}</Key> 고르기 · <Key>Space</Key> 사용
            {showKillerKeys && (
              <>
                {" "}· <Key tone="rose">F</Key> 훔치기 · <Key tone="rose">R</Key> 고른 물건 넘기기
              </>
            )}
          </div>
        )}
        <div className="pointer-events-auto flex gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/85 p-1.5 shadow-xl">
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
                title={blocked ?? def.desc}
                onPointerDown={(event) => {
                  event.preventDefault();
                  press(slot.uid);
                }}
                className={`relative flex flex-col items-center justify-center rounded-lg border-2 px-0.5 text-center transition ${
                  isPicked ? "border-amber-300 bg-slate-800 shadow-[0_0_10px_rgba(252,211,77,0.5)]" : weapon ? "border-rose-800 bg-slate-900" : "border-slate-700 bg-slate-900"
                } ${blocked ? "opacity-50" : ""}`}
                style={{ width: size, height: size, touchAction: "none" }}
              >
                <span className="absolute top-0.5 left-1 text-[10px] font-black text-slate-400">{index + 1}</span>
                {slot.usesLeft >= 0 && <span className="absolute top-0.5 right-1 text-[10px] font-bold text-sky-300">{slot.usesLeft}</span>}
                <span className={`line-clamp-2 text-[11px] leading-tight font-bold ${weapon ? "text-rose-200" : "text-slate-100"}`}>{def.name}</span>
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
          className={`absolute right-[108px] bottom-10 z-20 flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 text-white shadow-xl ${
            pickedWeapon ? "border-rose-300 bg-rose-700/90" : "border-sky-300 bg-sky-700/90"
          }`}
          style={{ touchAction: "none" }}
        >
          <span className="text-sm font-black">{pickedWeapon ? "살해" : "사용"}</span>
          <span className="max-w-[58px] truncate px-1 text-[9px] font-bold">{pickedDef?.name}</span>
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
            className="absolute right-6 bottom-[188px] z-20 flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-rose-400 bg-slate-900/90 text-rose-200 shadow-xl"
            style={{ touchAction: "none" }}
          >
            <span className="text-lg font-black">F</span>
            <span className="text-[9px] font-bold">훔치기</span>
          </button>
          <button
            type="button"
            onPointerDown={(event) => {
              event.preventDefault();
              giveNearby(picked, ctxRef.current);
            }}
            className="absolute right-6 bottom-[116px] z-20 flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-rose-400 bg-slate-900/90 text-rose-200 shadow-xl"
            style={{ touchAction: "none" }}
          >
            <span className="text-lg font-black">R</span>
            <span className="text-[9px] font-bold">넘기기</span>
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
