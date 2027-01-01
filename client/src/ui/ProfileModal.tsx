import { JOBS, killModeLabel, type IdentityMessage, type PlayerView, type RoomView } from "@mystery/shared";
import { IdCard } from "./IdCard";
import { useBackdropClose } from "./useBackdropClose";

interface ProfileModalProps {
  room: RoomView | null;
  me: PlayerView | null;
  identity: IdentityMessage | null;
  onClose: () => void;
}

export function ProfileModal({ room, me, identity, onClose }: ProfileModalProps) {
  const backdrop = useBackdropClose(onClose);
  const job = me?.job ? JOBS[me.job] : null;
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4" {...backdrop}>
      <div className="max-h-full w-full overflow-y-auto overscroll-contain max-w-xl rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-amber-300">내 프로필</h2>
          <button type="button" onClick={onClose} className="px-2 text-sm font-bold text-slate-400">✕</button>
        </div>
        {!me?.profileReady && (
          <p className="text-sm text-slate-300">게임 시작 전입니다. 방장이 시작하면 이름, 나이, 성별, 직업과 살인마 여부가 배정됩니다.</p>
        )}
        {me?.profileReady && (
          <div className="space-y-3">
            <IdCard
              name={me.characterName}
              age={me.age}
              gender={me.gender}
              job={me.job}
              bloody={identity?.isKiller === true}
            />
            <dl className="space-y-2 text-sm">
              <Row label="패시브" value={job?.passive ?? "-"} />
            </dl>
            <div className="rounded-xl border border-rose-900/70 bg-rose-950/40 px-3 py-2 text-sm">
              <div className="text-[11px] font-bold text-rose-300">살인마 여부 (본인 화면만)</div>
              <div className={`mt-1 text-lg font-extrabold ${identity?.isKiller ? "text-rose-400" : "text-slate-100"}`}>
                {identity?.isKiller ? "살인마" : identity ? "아님 (시민)" : "확인 중"}
              </div>
            </div>
          </div>
        )}
        {room && (
          <p className="mt-3 text-xs text-slate-400">방 규칙: {killModeLabel(room.playerKillMode)}</p>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <dt className="w-16 shrink-0 text-slate-500">{label}</dt>
      <dd className="text-slate-100">{value}</dd>
    </div>
  );
}
