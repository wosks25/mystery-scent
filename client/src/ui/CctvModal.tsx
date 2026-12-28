import { useEffect, useRef, useState } from "react";
import { FLOOR_LABEL, MAPS, ZONES, isMapId, type CctvFeed, type FloorId } from "@mystery/shared";
import { eventBus } from "../bridge/EventBus";
import { useBackdropClose } from "./useBackdropClose";

const CANVAS_W = 320;
const CANVAS_H = 220;

/**
 * CCTV실 화면 (어몽어스 감시실처럼): 층을 고르면 그 층 계단·엘리베이터 쪽 카메라들이 실시간으로 보인다.
 * 서버가 0.3초마다 화면 안의 사람·NPC·시체 위치를 보내 준다. 정전이면 화면이 꺼진다.
 */
export function CctvModal({ mapId, startFloor, onClose }: { mapId: string; startFloor: FloorId; onClose: () => void }) {
  const backdrop = useBackdropClose(onClose);
  const floors = MAPS[isMapId(mapId) ? mapId : "MANSION"].floors;
  const [floor, setFloor] = useState<FloorId>(floors.includes(startFloor) ? startFloor : floors[0]!);
  const [feed, setFeed] = useState<CctvFeed | null>(null);

  useEffect(() => {
    const offs = [
      eventBus.on("cctv", (next) => setFeed(next)),
      eventBus.on("cctvStop", ({ reason }) => {
        eventBus.emit("notice", { text: reason });
        onClose();
      }),
    ];
    return () => {
      for (const off of offs) off();
      eventBus.emit("ui:cctv", { off: true });
    };
  }, [onClose]);

  useEffect(() => {
    setFeed(null);
    eventBus.emit("ui:cctv", { floor });
  }, [floor]);

  const cams = feed && feed.floor === floor ? feed.cams : [];
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-2 sm:p-4" {...backdrop}>
      <div className="flex max-h-full w-full max-w-3xl flex-col overflow-y-auto rounded-2xl border border-emerald-700 bg-slate-950 p-3 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-emerald-300">
            <span className="mr-1 animate-pulse text-rose-500">●</span>CCTV · {FLOOR_LABEL[floor]} 계단·엘리베이터
          </h2>
          <button type="button" onClick={onClose} className="px-2 text-sm font-bold text-slate-400">✕</button>
        </div>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {floors.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setFloor(id)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${id === floor ? "border-emerald-400 bg-emerald-500/20 text-emerald-100" : "border-slate-700 bg-slate-900 text-slate-300"}`}
            >
              {FLOOR_LABEL[id]}
            </button>
          ))}
        </div>
        {feed?.off && feed.floor === floor ? (
          <div className="flex h-40 items-center justify-center rounded-lg border border-slate-800 bg-black text-sm font-bold text-slate-500">
            정전으로 CCTV가 꺼져 있습니다. 전기를 복구하세요.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {cams.length === 0 && <div className="col-span-full py-10 text-center text-xs text-slate-500">화면을 불러오는 중…</div>}
            {cams.map((cam) => (
              <CamView key={cam.id} cam={cam} />
            ))}
          </div>
        )}
        <p className="mt-2 text-[11px] text-slate-500">모니터 앞에서 벗어나면 꺼집니다. 은신 중인 사람은 찍히지 않습니다.</p>
      </div>
    </div>
  );
}

function CamView({ cam }: { cam: CctvFeed["cams"][number] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = CANVAS_W * dpr;
    canvas.height = CANVAS_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sx = CANVAS_W / cam.w;
    const sy = CANVAS_H / cam.h;
    const tx = (x: number) => (x - cam.x) * sx;
    const ty = (y: number) => (y - cam.y) * sy;
    const zone = ZONES[cam.floor];
    // 바닥·방·벽 (녹색 감시 화면 느낌)
    ctx.fillStyle = "#04130c";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = "#0b2618";
    for (const room of zone.rooms) ctx.fillRect(tx(room.x), ty(room.y), room.w * sx, room.h * sy);
    ctx.fillStyle = "#3f6f55";
    for (const wall of zone.walls) ctx.fillRect(tx(wall.x), ty(wall.y), Math.max(1.5, wall.w * sx), Math.max(1.5, wall.h * sy));
    // 사람·NPC·시체
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    for (const actor of cam.actors) {
      const x = tx(actor.x);
      const y = ty(actor.y);
      if (actor.kind === "corpse") {
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - 7, y - 7);
        ctx.lineTo(x + 7, y + 7);
        ctx.moveTo(x + 7, y - 7);
        ctx.lineTo(x - 7, y + 7);
        ctx.stroke();
        ctx.fillStyle = "#fca5a5";
        ctx.fillText(`${actor.name} (시체)`, x, y - 10);
        continue;
      }
      ctx.fillStyle = actor.kind === "player" ? (actor.color ?? "#e2e8f0") : "#94a3b8";
      ctx.beginPath();
      ctx.arc(x, y, actor.kind === "player" ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#020617";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = actor.kind === "player" ? "#f8fafc" : "#94a3b8";
      ctx.fillText(actor.name, x, y - 10);
    }
    // 화면 테두리 글자
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(2,6,23,0.7)";
    ctx.fillRect(0, 0, CANVAS_W, 16);
    ctx.fillStyle = "#86efac";
    ctx.font = "bold 10px monospace";
    ctx.fillText(`CAM ${cam.label}`, 6, 11);
    ctx.fillStyle = "#f43f5e";
    ctx.textAlign = "right";
    const t = new Date();
    const hms = [t.getHours(), t.getMinutes(), t.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
    ctx.fillText(`● REC ${hms}`, CANVAS_W - 6, 11);
    // 주사선
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    for (let y = 16; y < CANVAS_H; y += 3) ctx.fillRect(0, y, CANVAS_W, 1);
  }, [cam]);
  return <canvas ref={ref} style={{ width: "100%", aspectRatio: `${CANVAS_W} / ${CANVAS_H}` }} className="rounded-md border border-emerald-900 bg-black" />;
}
