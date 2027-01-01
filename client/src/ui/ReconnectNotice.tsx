import { useEffect, useState } from "react";
import { eventBus } from "../bridge/EventBus";

const GRACE_SEC = 30;

/** 연결이 끊겼을 때: 자동으로 다시 연결하는 동안 화면을 가리고 남은 시간을 보여준다 */
export function ReconnectNotice() {
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => eventBus.on("net:reconnecting", (on) => {
    const at = performance.now();
    setNow(at);
    setSince((prev) => (on ? prev ?? at : null));
  }), []);
  useEffect(() => {
    if (since === null) return;
    const timer = window.setInterval(() => setNow(performance.now()), 250);
    return () => window.clearInterval(timer);
  }, [since]);
  if (since === null) return null;
  const left = Math.max(0, Math.ceil(GRACE_SEC - (now - since) / 1000));
  return (
    <div role="alert" className="absolute inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-4">
      <div className="max-h-full w-full overflow-y-auto overscroll-contain max-w-sm rounded-2xl border border-amber-500/70 bg-slate-900 p-5 text-center shadow-2xl">
        <p className="text-base font-extrabold text-amber-300">연결이 끊겼습니다. 다시 연결하는 중…</p>
        <p className="mt-2 text-sm text-slate-200">{left}초 안에 연결되면 하던 게임을 그대로 이어서 합니다.</p>
        <button type="button" onClick={() => eventBus.emit("ui:leave", null)} className="mt-4 rounded-lg bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200">
          기다리지 않고 나가기
        </button>
      </div>
    </div>
  );
}
