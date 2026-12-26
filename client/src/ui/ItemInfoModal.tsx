import { ITEMS, isItemId, type PlayerView } from "@mystery/shared";
import { useBackdropClose } from "./useBackdropClose";

const CATEGORY: Record<string, string> = {
  MURDER_WEAPON: "살해도구 · 살인마만 사용 (시민은 보관·교환만)",
  MURDER_SUPPORT: "살인 보조",
  DEDUCTION_TOOL: "추리·조사 도구",
  EVIDENCE: "증거품 · 몸수색에 노출",
};

/** Tab 아이템 설명: 내 가방의 아이템마다 용도·사용 가능 직업·제약을 보여준다. */
export function ItemInfoModal({ me, onClose }: { me: PlayerView | null; onClose: () => void }) {
  const backdrop = useBackdropClose(onClose);
  const slots = me?.inventory.filter((slot) => isItemId(slot.itemId)) ?? [];
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4" {...backdrop}>
      <div className="flex max-h-full w-full max-w-md flex-col rounded-2xl border border-emerald-700 bg-slate-900 p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-emerald-300">아이템 설명 (Tab)</h2>
          <button type="button" onClick={onClose} className="px-2 text-sm font-bold text-slate-400">✕</button>
        </div>
        {slots.length === 0 && <p className="text-xs text-slate-400">가방이 비어 있습니다.</p>}
        <ul className="min-h-0 space-y-1.5 overflow-y-auto">
          {slots.map((slot) => {
            const def = ITEMS[slot.itemId as keyof typeof ITEMS];
            return (
              <li key={slot.uid} className="rounded-lg bg-slate-950 px-3 py-2">
                <div className="flex items-center justify-between">
                  <strong className="text-sm text-slate-100">{def.name}</strong>
                  <span className="font-mono text-[10px] text-slate-400">{slot.usesLeft < 0 ? "무제한" : `${slot.usesLeft}회 남음`}</span>
                </div>
                <p className="text-[10px] text-slate-500">{CATEGORY[def.category]}{def.who ? ` · 사용: ${def.who}` : ""}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-300">{def.desc}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
