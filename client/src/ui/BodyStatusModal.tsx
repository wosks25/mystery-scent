import { bagLimit, bagWeightLabel, type PlayerView } from "@mystery/shared";
import { useBackdropClose } from "./useBackdropClose";

interface BodyStatusModalProps {
  me: PlayerView | null;
  onClose: () => void;
}

/**
 * F7 본인 몸 상태 확인 창.
 * 세탁 후 남는 루미놀 이력(hadBloodEver)은 서버 스키마에도 포함하지 않고 여기서도 절대 표시하지 않는다.
 */
export function BodyStatusModal({ me, onClose }: BodyStatusModalProps) {
  const backdrop = useBackdropClose(onClose);
  const raincoatEquipped = Boolean(me?.inventory.some((slot) => slot.itemId === "raincoat" && slot.equipped));
  const count = me?.inventory.length ?? 0;
  const max = me ? bagLimit(me.job, me.profileReady) : 6;
  const weight = bagWeightLabel(count);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4" {...backdrop}>
      <div className="max-h-full w-full overflow-y-auto overscroll-contain max-w-sm rounded-2xl border border-amber-700/70 bg-slate-900 p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-amber-300">내 몸 상태 (F7)</h2>
          <button type="button" onClick={onClose} className="px-2 text-sm font-bold text-slate-400">✕</button>
        </div>
        {!me && <p className="text-xs text-slate-400">방에 입장한 뒤 확인할 수 있습니다.</p>}
        {me && (
          <dl className="space-y-2 text-sm">
            <Row label="혈흔" value={me.hasBlood ? "묻어 있음" : "깨끗함"} tone={me.hasBlood ? "text-rose-300 font-bold" : "text-emerald-300"} />
            <Row label="흙" value={me.hasMud ? "묻어 있음" : "없음"} tone={me.hasMud ? "text-amber-300 font-bold" : "text-slate-300"} />
            <Row label="먼지" value={me.hasDust ? "묻어 있음" : "없음"} tone={me.hasDust ? "text-stone-200 font-bold" : "text-slate-300"} />
            <Row label="옷이 젖어있음" value={me.isWet ? "젖어 있음" : "아니오"} tone={me.isWet ? "text-sky-300 font-bold" : "text-slate-300"} />
            <Row label="비옷 착용" value={raincoatEquipped ? "착용 중" : "미착용"} tone={raincoatEquipped ? "text-sky-300 font-bold" : "text-slate-400"} />
            <Row label="가방 무게" value={`${weight} (${count}/${max}칸)`} tone="text-slate-100 font-bold" />
          </dl>
        )}
        {me && !me.hasBlood && !me.hasMud && !me.hasDust && !me.isWet && (
          <p className="mt-3 text-center text-xs font-bold text-emerald-300">이상이 없습니다.</p>
        )}
      </div>
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-slate-950 px-3 py-2">
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className={`text-xs ${tone}`}>{value}</dd>
    </div>
  );
}
