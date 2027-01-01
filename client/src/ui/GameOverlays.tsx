import { useEffect, useState } from "react";
import {
  MAPS,
  FLOOR_LABEL,
  WORLD_H,
  WORLD_W,
  ZONES,
  type CoopRequestMessage,
  type FriskResultMessage,
  type MapId,
  type PlayerView,
  type RoomView,
  type SurveillanceMessage,
} from "@mystery/shared";
import { eventBus } from "../bridge/EventBus";
import { serverNow } from "../bridge/serverClock";

/**
 * 0.25초마다 다시 그려 남은 시간을 갱신한다.
 * 타이머가 멈춘 뒤(active=false)에도 마지막 값에 갇히지 않도록 항상 실제 현재 시각 이상을 돌려준다.
 */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setNow(serverNow()), 250);
    return () => window.clearInterval(timer);
  }, [active]);
  return Math.max(now, serverNow());
}

function secondsLeft(until: number, now: number): number {
  return Math.max(0, Math.ceil((until - now) / 1000));
}

export function FriskModal({ data, onClose }: { data: FriskResultMessage; onClose: () => void }) {
  const now = useNow(true);
  const left = secondsLeft(data.until, now);
  useEffect(() => {
    if (left <= 0) onClose();
  }, [left, onClose]);
  return (
    <div className="pointer-events-auto absolute top-16 left-1/2 z-30 w-80 -translate-x-1/2 rounded-2xl border border-rose-600/80 bg-slate-950/95 p-4 shadow-2xl">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-extrabold text-rose-300">몸수색 · {data.targetName}</h2>
        <span className="font-mono text-xs text-slate-400">{left}초</span>
      </div>
      {data.items.length === 0
        ? <p className="text-xs text-emerald-300">살해도구와 피묻은 비옷이 없습니다.</p>
        : (
          <ul className="space-y-1">
            {data.items.map((name, i) => (
              <li key={`${name}-${i}`} className="rounded bg-rose-950/70 px-2 py-1 text-xs font-bold text-rose-200">{name}</li>
            ))}
          </ul>
        )}
    </div>
  );
}

export function CoopModal({ data, onClose }: { data: CoopRequestMessage; onClose: () => void }) {
  const now = useNow(true);
  const left = secondsLeft(data.expires, now);
  useEffect(() => {
    if (left <= 0) onClose();
  }, [left, onClose]);
  const reply = (accept: boolean) => {
    eventBus.emit("ui:coopReply", { accept });
    onClose();
  };
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="max-h-full w-full overflow-y-auto overscroll-contain max-w-sm rounded-2xl border border-sky-600 bg-slate-900 p-4 shadow-2xl">
        <h2 className="text-base font-extrabold text-sky-300">경찰 협조요청</h2>
        <p className="mt-2 text-sm text-slate-200">
          경찰 <strong>{data.fromName}</strong>님이 몸수색 협조를 요청했습니다. 수락하면 가방의 살해도구와 피묻은 비옷이 공개됩니다.
        </p>
        <p className="mt-1 text-[11px] text-slate-500">{left}초 후 자동 취소</p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => reply(true)} className="flex-1 rounded-lg bg-sky-600 py-2 text-sm font-bold text-white">수락</button>
          <button type="button" onClick={() => reply(false)} className="flex-1 rounded-lg bg-slate-700 py-2 text-sm font-bold text-slate-100">거절</button>
        </div>
      </div>
    </div>
  );
}

const MAP_W = 150;
const MAP_H = (MAP_W * WORLD_H) / WORLD_W;

export function SurveillanceOverlay({ data, mapId, onClose }: { data: SurveillanceMessage; mapId: MapId; onClose: () => void }) {
  const now = useNow(true);
  const left = secondsLeft(data.until, now);
  useEffect(() => {
    if (left <= 0) onClose();
  }, [left, onClose]);
  const sx = MAP_W / WORLD_W;
  return (
    <div className="pointer-events-none absolute top-14 left-3 z-20 rounded-xl border border-violet-600/70 bg-slate-950/90 p-2">
      <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-violet-200">
        <span>플레이어 감시 (익명)</span>
        <span className="font-mono">{left}초</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {MAPS[mapId].floors.map((floor) => (
          <div key={floor}>
            <div className="text-[10px] text-slate-400">{FLOOR_LABEL[floor]}</div>
            <svg width={MAP_W} height={MAP_H} className="rounded bg-slate-900">
              {ZONES[floor].rooms.map((room) => (
                <rect key={room.name} x={room.x * sx} y={room.y * sx} width={room.w * sx} height={room.h * sx} fill="#1e293b" stroke="#334155" strokeWidth={0.5} />
              ))}
              {data.pings.filter((p) => p.floor === floor).map((p, i) => (
                <circle key={i} cx={p.x * sx} cy={p.y * sx} r={3.5} fill="#f472b6" />
              ))}
            </svg>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DeductionModal({ room, me }: { room: RoomView; me: PlayerView }) {
  const now = useNow(true);
  const [voted, setVoted] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const candidates = room.players.filter((p) => p.isAlive && p.sessionId !== me.sessionId);
  const alive = room.players.filter((p) => p.isAlive).length;
  if (hidden) {
    return (
      <button type="button" onClick={() => setHidden(false)} className="absolute top-16 right-3 z-[45] animate-pulse rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white shadow-xl">
        투표창 열기 ({secondsLeft(room.phaseEndsAt, now)}초)
      </button>
    );
  }
  return (
    // 다른 창보다 위에(z-45), 화면이 낮은 휴대폰 가로 화면에서도 목록이 잘리지 않게 스크롤
    <div className="absolute inset-0 z-[45] flex items-center justify-center bg-slate-950/70 p-2 sm:p-4">
      <div className="flex max-h-full w-full max-w-md flex-col overflow-y-auto overscroll-contain rounded-2xl border border-indigo-500 bg-slate-900 p-3 shadow-2xl sm:p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-indigo-300">추리 투표 — 살인마를 지목하세요</h2>
          <span className="shrink-0 font-mono text-sm font-bold text-amber-300">{secondsLeft(room.phaseEndsAt, now)}초</span>
        </div>
        <p className="mt-1 text-[11px] text-slate-400">
          단 한 번의 추리입니다. 최다 득표자가 살인마면 시민 승리, 틀리거나 동점이면 즉시 살인마 승리. 투표 {room.votesCast}/{alive}
        </p>
        {!me.isAlive && <p className="mt-3 text-sm text-violet-300">유령은 투표할 수 없습니다.</p>}
        {me.isAlive && (
          <ul className="mt-3 space-y-1.5">
            {candidates.map((p) => (
              <li key={p.sessionId}>
                <button
                  type="button"
                  onClick={() => {
                    setVoted(p.sessionId);
                    eventBus.emit("ui:vote", { targetId: p.sessionId });
                  }}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm ${voted === p.sessionId ? "border-amber-400 bg-amber-500/15 text-amber-100" : "border-slate-700 bg-slate-950 text-slate-100 hover:border-indigo-400"}`}
                >
                  <span className="flex flex-col leading-tight">
                    <span className="font-bold">{p.characterName || "(이름 없음)"}</span>
                    <span className="text-xs text-sky-300">닉네임 · {p.nickname}</span>
                  </span>
                  {voted === p.sessionId && <span className="text-xs font-bold">지목함</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick={() => setHidden(true)} className="mt-3 w-full rounded-lg bg-slate-800 py-1.5 text-xs text-slate-300">
          잠시 닫고 토론하기
        </button>
      </div>
    </div>
  );
}

export function ResultModal({ room }: { room: RoomView }) {
  const now = useNow(true);
  const citizens = room.winner === "CITIZEN";
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4">
      <div className={`max-h-full w-full overflow-y-auto overscroll-contain max-w-md rounded-2xl border p-5 text-center shadow-2xl ${citizens ? "border-emerald-500 bg-emerald-950/90" : "border-rose-600 bg-rose-950/90"}`}>
        <h2 className={`text-2xl font-black ${citizens ? "text-emerald-300" : "text-rose-300"}`}>{citizens ? "시민 승리" : "살인마 승리"}</h2>
        <p className="mt-2 text-sm text-slate-100">{room.resultText}</p>
        <p className="mt-3 text-sm text-slate-300">살인마: <strong className="text-amber-300">{room.killerName}</strong></p>
        <p className="mt-3 text-xs text-slate-400">{secondsLeft(room.phaseEndsAt, now)}초 후 로비로 돌아갑니다.</p>
      </div>
    </div>
  );
}
