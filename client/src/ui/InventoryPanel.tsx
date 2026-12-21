import { useState } from "react";
import { INVESTIGATE_RADIUS, ITEMS, bagLimit, isItemId, type IdentityMessage, type PlayerView, type RoomView } from "@mystery/shared";
import { eventBus, type SelectedActor } from "../bridge/EventBus";
import { useNow } from "./GameOverlays";

const CORPSE_TOOLS = new Set(["magnifier", "corpse_state", "poison_test", "evidence_bag"]);
const PLAYER_TOOLS = new Set(["body_check", "luminol", "frisk", "e_bracelet"]);
/** 가방에 있기만 하면 효과가 나는 아이템 / 증거품 — 사용 버튼 대신 상태만 표시 */
const PASSIVES = new Set(["silencer", "laser_sight"]);

function nearestCorpse(room: RoomView, me: PlayerView): string {
  let best = "";
  let bestDist = INVESTIGATE_RADIUS;
  for (const corpse of room.corpses) {
    if (!corpse.inSight || corpse.floor !== me.floor) continue;
    const d = Math.hypot(corpse.x - me.x, corpse.y - me.y);
    if (d <= bestDist) {
      best = corpse.id;
      bestDist = d;
    }
  }
  return best;
}

interface InventoryPanelProps {
  room: RoomView;
  me: PlayerView;
  identity: IdentityMessage | null;
  selected: SelectedActor | null;
  hasRemoteBomb: boolean;
  killReadyAt: number;
}

export function InventoryPanel({ room, me, identity, selected, hasRemoteBomb, killReadyAt }: InventoryPanelProps) {
  const max = bagLimit(me.job, me.profileReady);
  const isKiller = identity?.isKiller === true;
  const playing = room.phase === "PLAYING";
  const inGame = room.phase === "PLAYING" || room.phase === "DEDUCTION";
  const now = useNow(isKiller && killReadyAt > Date.now());
  const killWait = isKiller ? Math.max(0, Math.ceil((killReadyAt - now) / 1000)) : 0;
  const [bagUid, setBagUid] = useState<string | null>(null);
  const pickingTrash = Boolean(bagUid && me.inventory.some((slot) => slot.uid === bagUid));

  const use = (slotUid: string, itemId: string) => {
    if (pickingTrash) {
      if (slotUid !== bagUid) eventBus.emit("ui:useItem", { slotUid: bagUid!, targetType: "slot", targetId: slotUid });
      setBagUid(null);
      return;
    }
    if (itemId === "trash_bag") {
      setBagUid(slotUid);
      return;
    }
    if (CORPSE_TOOLS.has(itemId)) {
      eventBus.emit("ui:useItem", { slotUid, targetType: "corpse", targetId: nearestCorpse(room, me) });
      return;
    }
    if (PLAYER_TOOLS.has(itemId)) {
      eventBus.emit("ui:useItem", { slotUid, targetType: "player", targetId: selected?.type === "player" ? selected.id : "" });
      return;
    }
    eventBus.emit("ui:useItem", { slotUid, targetType: selected?.type ?? "none", targetId: selected?.id ?? "" });
  };

  return (
    <section className="rounded-xl border border-slate-700 bg-slate-950 p-2.5">
      <div className="mb-1.5 flex items-center justify-between">
        <h2 className="text-xs font-extrabold text-slate-200">가방 ({me.inventory.length}/{max})</h2>
        {killWait > 0 && (
          <span className="rounded bg-rose-950 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-300">
            살인 쿨 {Math.floor(killWait / 60)}:{String(killWait % 60).padStart(2, "0")}
          </span>
        )}

      </div>
      {pickingTrash && (
        <p className="mb-1.5 rounded bg-amber-900/60 px-2 py-1 text-[11px] font-bold text-amber-200">
          쓰레기봉투: 영구히 없앨 아이템을 고르세요. (봉투를 다시 누르면 취소)
        </p>
      )}
      {selected && (
        <p className="mb-1.5 text-[11px] text-rose-300">
          선택 대상: <strong>{selected.name}</strong> ({selected.type === "npc" ? "NPC" : "플레이어"})
        </p>
      )}
      {isKiller && playing && selected?.type === "player" && (
        <div className="mb-1.5 flex items-center justify-between rounded bg-rose-950/60 px-2 py-1">
          <span className="text-[10px] text-rose-200">밀착해서 몰래: 물건 옆 [넘기기] 또는</span>
          <button
            type="button"
            onClick={() => eventBus.emit("ui:steal", { targetId: selected.id })}
            className="rounded bg-rose-800 px-2 py-0.5 text-[10px] font-bold text-white"
          >
            훔치기
          </button>
        </div>
      )}
      {!selected && isKiller && playing && (
        <p className="mb-1.5 text-[10px] text-slate-500">맵에서 NPC나 플레이어를 클릭해 대상으로 지정한 뒤 도구를 사용하세요.</p>
      )}
      {me.inventory.length === 0 && (
        <p className="text-[11px] text-slate-500">가구 앞의 노란 돋보기 표시(파밍 지점)에서 E 키로 아이템을 줍습니다. 다른 가구도 E 키로 살펴볼 수 있습니다.</p>
      )}
      <ul className="space-y-1">
        {me.inventory.map((slot) => {
          const def = isItemId(slot.itemId) ? ITEMS[slot.itemId] : null;
          if (!def) return null;
          const isWeapon = def.category === "MURDER_WEAPON";
          const weaponBlocked = isWeapon && !isKiller;
          const isBloodyCoat = def.id === "bloody_raincoat";
          const passive = PASSIVES.has(def.id) || def.category === "EVIDENCE";
          const canGive = isKiller && playing && selected?.type === "player" && !pickingTrash;
          const label = slot.usesLeft >= 0 ? `${def.name} (${slot.usesLeft})` : def.name;
          const actionText = pickingTrash
            ? (slot.uid === bagUid ? "취소" : "버리기")
            : buttonLabel(def.id, slot.equipped, hasRemoteBomb, weaponBlocked);
          const disabled = pickingTrash
            ? false
            : passive || !me.isAlive || !inGame || weaponBlocked || isBloodyCoat || (isWeapon && (!playing || (killWait > 0 && !(def.id === "remote_bomb" && !hasRemoteBomb))));

          return (
            <li key={slot.uid} className="flex items-center justify-between gap-2 rounded-lg bg-slate-900 px-2 py-1.5">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-100">
                  {label}
                  {slot.equipped && <span className="ml-1 text-[10px] text-sky-300">착용 중</span>}
                </div>
                <div className="truncate text-[10px] text-slate-500">
                  {isWeapon
                    ? (isKiller ? "살해도구" : "살해도구 · 시민 사용 불가")
                    : def.category === "EVIDENCE"
                      ? "증거품 · 몸수색에 노출"
                      : PASSIVES.has(def.id)
                        ? "소지형 패시브"
                        : def.category === "MURDER_SUPPORT" ? "보조 도구" : "추리 도구"}
                </div>
              </div>
              {canGive && !slot.equipped && (
                <button
                  type="button"
                  onClick={() => eventBus.emit("ui:give", { targetId: selected.id, slotUid: slot.uid })}
                  className="shrink-0 rounded bg-rose-900 px-1.5 py-1 text-[10px] font-bold text-rose-100"
                >
                  넘기기
                </button>
              )}
              <button
                type="button"
                disabled={disabled}
                onClick={() => use(slot.uid, def.id)}
                className={`shrink-0 rounded px-2 py-1 text-[11px] font-bold disabled:opacity-40 ${
                  isWeapon
                    ? "bg-rose-700 text-white hover:bg-rose-600"
                    : def.id === "raincoat"
                      ? "bg-sky-700 text-white hover:bg-sky-600"
                      : "bg-slate-700 text-slate-100 hover:bg-slate-600"
                }`}
              >
                {actionText}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function buttonLabel(itemId: string, equipped: boolean, hasRemoteBomb: boolean, weaponBlocked: boolean): string {
  if (weaponBlocked) return "사용 불가";
  if (itemId === "bloody_raincoat") return "착용 불가";
  if (itemId === "raincoat") return equipped ? "벗기" : "착용";
  if (PASSIVES.has(itemId)) return "소지 중";
  if (itemId === "button" || itemId === "empty_vial" || itemId === "bloody_raincoat") return "증거품";
  if (itemId === "e_bracelet") return "팔찌 채우기";
  if (itemId === "time_bomb" || itemId === "dry_ice") return "설치";
  if (itemId === "remote_bomb") return hasRemoteBomb ? "기폭" : "설치";
  if (CORPSE_TOOLS.has(itemId)) return itemId === "evidence_bag" ? "현장 인멸" : "시체 조사";
  if (PLAYER_TOOLS.has(itemId)) return itemId === "frisk" ? "몸수색" : "대상 검사";
  if (itemId === "trash_bag") return "고르기";
  return "사용";
}
