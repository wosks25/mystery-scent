import { ITEMS, isItemId, type PlayerView, type TrashBinView } from "@mystery/shared";
import { eventBus } from "../bridge/EventBus";
import { useBackdropClose } from "./useBackdropClose";

interface TrashModalProps {
  bin: TrashBinView;
  me: PlayerView;
  onClose: () => void;
}

export function TrashModal({ bin, me, onClose }: TrashModalProps) {
  const backdrop = useBackdropClose(onClose);
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4" {...backdrop}>
      <div className="max-h-full w-full overflow-y-auto overscroll-contain max-w-lg rounded-2xl border border-emerald-700/70 bg-slate-900 p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-emerald-300">{bin.label}</h2>
          <button type="button" onClick={onClose} className="px-2 text-sm font-bold text-slate-400">✕</button>
        </div>
        <p className="mb-3 text-[11px] text-slate-400">
          아이템을 유기하거나 다른 사람과 교환할 수 있습니다.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <section className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
            <h3 className="mb-2 text-xs font-bold text-slate-300">쓰레기통 안 ({bin.items.length})</h3>
            {bin.items.length === 0 && <p className="text-[11px] text-slate-500">비어 있습니다.</p>}
            <ul className="space-y-1.5">
              {bin.items.map((slot) => (
                <li key={slot.uid} className="flex items-center justify-between gap-2 rounded-lg bg-slate-900 px-2.5 py-1.5">
                  <span className="truncate text-xs text-slate-100">{slotLabel(slot.itemId, slot.usesLeft)}</span>
                  <button
                    type="button"
                    onClick={() => eventBus.emit("ui:trashTake", { binId: bin.id, slotUid: slot.uid })}
                    className="shrink-0 rounded bg-emerald-700 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-emerald-600"
                  >
                    꺼내기
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
            <h3 className="mb-2 text-xs font-bold text-slate-300">내 가방 ({me.inventory.length})</h3>
            {me.inventory.length === 0 && <p className="text-[11px] text-slate-500">들고 있는 아이템이 없습니다.</p>}
            <ul className="space-y-1.5">
              {me.inventory.map((slot) => (
                <li key={slot.uid} className="flex items-center justify-between gap-2 rounded-lg bg-slate-900 px-2.5 py-1.5">
                  <span className="truncate text-xs text-slate-100">
                    {slotLabel(slot.itemId, slot.usesLeft)}{slot.equipped ? " (착용)" : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => eventBus.emit("ui:trashDrop", { binId: bin.id, slotUid: slot.uid })}
                    className="shrink-0 rounded bg-slate-700 px-2 py-0.5 text-[11px] font-bold text-slate-100 hover:bg-slate-600"
                  >
                    버리기
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

function slotLabel(itemId: string, usesLeft: number): string {
  const name = isItemId(itemId) ? ITEMS[itemId].name : itemId;
  return usesLeft >= 0 ? `${name} (${usesLeft})` : name;
}
