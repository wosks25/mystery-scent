import { useEffect, useRef } from "react";
import { FLOOR_LABEL, FURNITURE, LANDMARKS, WORLD_H, WORLD_W, ZONES, type FloorId } from "@mystery/shared";
import { useBackdropClose } from "./useBackdropClose";

interface BlueprintProps {
  floor: FloorId;
  onClose: () => void;
}

const SCALE = 600 / WORLD_W;

export function Blueprint({ floor, onClose }: BlueprintProps) {
  const backdrop = useBackdropClose(onClose);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const zone = ZONES[floor];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1;
    for (const room of zone.rooms) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(room.x * SCALE, room.y * SCALE, room.w * SCALE, room.h * SCALE);
      ctx.strokeRect(room.x * SCALE, room.y * SCALE, room.w * SCALE, room.h * SCALE);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "11px sans-serif";
      ctx.fillText(room.name, room.x * SCALE + 4, room.y * SCALE + 14);
    }
    // 벽과 가구 윤곽 (도면처럼 흐릿하게)
    ctx.fillStyle = "#475569";
    for (const wall of zone.walls) ctx.fillRect(wall.x * SCALE, wall.y * SCALE, Math.max(1, wall.w * SCALE), Math.max(1, wall.h * SCALE));
    ctx.fillStyle = "#3f3a33";
    for (const item of FURNITURE) {
      if (item.floor !== floor || !item.solid) continue;
      ctx.fillRect(item.rect.x * SCALE, item.rect.y * SCALE, item.rect.w * SCALE, item.rect.h * SCALE);
    }
    for (const portal of zone.portals) {
      const caption = portal.kind === "left" ? "왼계" : portal.kind === "right" ? "오계" : portal.kind === "elevator" ? "엘베" : portal.label;
      dot(ctx, portal.x, portal.y, portal.kind === "elevator" ? "#818cf8" : "#fbbf24", caption);
    }
    for (const mark of LANDMARKS.filter((item) => item.floor === floor && (item.kind === "laundry" || item.kind === "deduction" || item.kind === "breaker" || item.kind === "sink"))) {
      dot(ctx, mark.x, mark.y, "#f472b6", mark.label);
    }
  }, [floor]);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4" {...backdrop}>
      <div className="w-full max-w-3xl rounded-2xl border border-sky-800 bg-slate-900 p-4" onClick={(event) => event.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-sky-300">비상도 (F6) · {FLOOR_LABEL[floor]}</h2>
          <button type="button" onClick={onClose} className="px-2 text-sm font-bold text-slate-400">✕</button>
        </div>
        <p className="mb-2 text-[11px] text-slate-500">방·벽·가구 배치와 왼계, 오계, 엘베, 세탁기, 세면대, 차단기, 추리대를 표시합니다. 다른 사람의 위치는 나오지 않습니다.</p>
        <canvas ref={canvasRef} width={600} height={WORLD_H * SCALE} className="h-auto w-full rounded-lg bg-slate-950" />
      </div>
    </div>
  );
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, label: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x * SCALE, y * SCALE, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "11px sans-serif";
  ctx.fillText(label, x * SCALE + 7, y * SCALE + 4);
}
