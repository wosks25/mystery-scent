import { useEffect, useMemo, useRef, useState } from "react";
import {
  FLOOR_LABEL,
  FURNITURE,
  LANDMARKS,
  MAPS,
  TRASH_BINS,
  WORLD_H,
  WORLD_W,
  ZONES,
  type FloorId,
  type MapId,
  type CorpsePinView,
} from "@mystery/shared";
import { eventBus } from "../bridge/EventBus";
import { useBackdropClose } from "./useBackdropClose";
import { useViewport } from "./useViewport";

interface BlueprintProps {
  /** 지금 내가 있는 층 (처음 열 때 이 층을 보여준다) */
  floor: FloorId;
  mapId: MapId;
  /** 내 위치 (지금 층에서만 표시) */
  me?: { x: number; y: number } | null;
  /** 살인마면 NPC 전원의 실시간 위치를 지도에 표시한다 */
  killer?: boolean;
  /** 신고됐거나 사망 60초가 지난 시체 위치 (모두에게 공개) */
  corpsePins?: CorpsePinView[];
  onClose: () => void;
}

/** 캔버스는 2배 해상도로 그려 글자가 또렷하게 보이게 한다. */
const CANVAS_W = 1200;
const SCALE = CANVAS_W / WORLD_W;
const CANVAS_H = Math.round(WORLD_H * SCALE);
/** 그리기 배율 (캔버스가 화면에 작게 보이면 커진다) */
let K = 1;

type MarkKind = "deduction" | "wash" | "trash" | "fuse" | "breaker" | "cctv";

interface Mark {
  kind: MarkKind;
  floor: FloorId;
  x: number;
  y: number;
  label: string;
}

const STYLE: Record<MarkKind, { color: string; icon: string; name: string }> = {
  deduction: { color: "#fbbf24", icon: "⚖", name: "추리대" },
  wash: { color: "#22d3ee", icon: "💧", name: "씻는 곳" },
  trash: { color: "#a3e635", icon: "🗑", name: "쓰레기통" },
  fuse: { color: "#f43f5e", icon: "⚡", name: "퓨즈" },
  breaker: { color: "#fb923c", icon: "🔌", name: "차단기" },
  cctv: { color: "#c084fc", icon: "📹", name: "CCTV" },
};

const ORDER: MarkKind[] = ["deduction", "cctv", "fuse", "breaker", "wash", "trash"];

function marksOf(floors: FloorId[]): Mark[] {
  const list: Mark[] = [];
  for (const mark of LANDMARKS) {
    if (!floors.includes(mark.floor)) continue;
    const kind: MarkKind | null =
      mark.kind === "deduction" ? "deduction"
        : mark.kind === "sink" || mark.kind === "laundry" ? "wash"
          : mark.kind === "fuse" ? "fuse"
            : mark.kind === "breaker" ? "breaker"
              : mark.kind === "cctv" ? "cctv"
              : null;
    if (kind) list.push({ kind, floor: mark.floor, x: mark.x, y: mark.y, label: mark.label });
  }
  for (const bin of TRASH_BINS) {
    if (floors.includes(bin.floor)) list.push({ kind: "trash", floor: bin.floor, x: bin.x, y: bin.y, label: bin.label });
  }
  return list;
}

type RadarNpc = { id: string; floor: string; x: number; y: number };

export function Blueprint({ floor, mapId, me, killer = false, corpsePins = [], onClose }: BlueprintProps) {
  const backdrop = useBackdropClose(onClose);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const floors = useMemo(() => {
    const list = MAPS[mapId]?.floors ?? [floor];
    return list.includes(floor) ? list : [floor, ...list];
  }, [mapId, floor]);
  const [shown, setShown] = useState<FloorId>(floor);
  const allMarks = useMemo(() => marksOf(floors), [floors]);
  const marks = allMarks.filter((m) => m.floor === shown);
  const { w: viewW } = useViewport();
  const [radar, setRadar] = useState<RadarNpc[]>([]);

  // 살인마: 지도를 열어 둔 동안만 서버에서 NPC 위치를 0.5초마다 받는다
  useEffect(() => {
    if (!killer) return;
    const off = eventBus.on("radar", (m) => setRadar(m.npcs));
    eventBus.emit("ui:radar", { on: true });
    return () => {
      off();
      eventBus.emit("ui:radar", { on: false });
    };
  }, [killer]);
  const radarHere = radar.filter((n) => n.floor === shown);
  const radarCount = (id: FloorId) => radar.filter((n) => n.floor === id).length;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const zone = ZONES[shown];
    // 화면에 작게 보일수록(휴대폰) 표시와 글자를 키운다
    K = Math.min(2.4, Math.max(1, 720 / (canvas.clientWidth || 720)));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    for (const room of zone.rooms) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(room.x * SCALE, room.y * SCALE, room.w * SCALE, room.h * SCALE);
      ctx.strokeRect(room.x * SCALE, room.y * SCALE, room.w * SCALE, room.h * SCALE);
      ctx.fillStyle = "#94a3b8";
      ctx.font = `${Math.round(20 * K)}px sans-serif`;
      ctx.fillText(room.name, room.x * SCALE + 8, room.y * SCALE + 8 + 18 * K);
    }
    // 벽과 가구 윤곽 (도면처럼 흐릿하게)
    ctx.fillStyle = "#475569";
    for (const wall of zone.walls) ctx.fillRect(wall.x * SCALE, wall.y * SCALE, Math.max(2, wall.w * SCALE), Math.max(2, wall.h * SCALE));
    ctx.fillStyle = "#3f3a33";
    for (const item of FURNITURE) {
      if (item.floor !== shown || !item.solid) continue;
      ctx.fillRect(item.rect.x * SCALE, item.rect.y * SCALE, item.rect.w * SCALE, item.rect.h * SCALE);
    }
    for (const portal of zone.portals) {
      const caption = portal.kind === "left" ? "왼계" : portal.kind === "right" ? "오계" : portal.kind === "elevator" ? "엘베" : portal.label;
      smallDot(ctx, portal.x, portal.y, portal.kind === "elevator" ? "#818cf8" : "#cbd5e1", caption);
    }
    // 중요 시설은 크게 강조
    for (const mark of marks) highlight(ctx, mark);
    for (const npc of radarHere) npcDot(ctx, npc.x, npc.y);
    for (const pin of corpsePins) if (pin.floor === shown) corpseMark(ctx, pin);
    if (me && shown === floor) meDot(ctx, me.x, me.y);
  }, [shown, marks, me, floor, viewW, radarHere, corpsePins]);

  // 시설이 어느 층에 있는지 한눈에: 누르면 그 층으로 간다
  const summary = ORDER.map((kind) => ({
    kind,
    floors: [...new Set(allMarks.filter((m) => m.kind === kind).map((m) => m.floor))],
  })).filter((s) => s.floors.length > 0);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-2 sm:p-4" {...backdrop}>
      <div className="flex max-h-full w-full max-w-3xl flex-col overflow-y-auto rounded-2xl border border-sky-800 bg-slate-900 p-3 sm:p-4" onClick={(event) => event.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-sky-300">비상도 (F6) · {FLOOR_LABEL[shown]}{shown === floor ? " · 지금 층" : ""}</h2>
          <button type="button" onClick={onClose} className="px-2 text-sm font-bold text-slate-400">✕</button>
        </div>

        <div className="mb-2 flex flex-wrap gap-1.5">
          {floors.map((id) => {
            const active = id === shown;
            const here = id === floor;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setShown(id)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${active ? "border-sky-400 bg-sky-500/20 text-sky-100" : "border-slate-700 bg-slate-950 text-slate-300 hover:border-sky-600"}`}
              >
                {here && "📍 "}{FLOOR_LABEL[id]}
                {killer && radar.length > 0 && <span className="ml-1 text-rose-300">·{radarCount(id)}</span>}
                {corpsePins.some((pin) => pin.floor === id) && <span className="ml-1">💀{corpsePins.filter((pin) => pin.floor === id).length}</span>}
              </button>
            );
          })}
        </div>

        <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} className="h-auto w-full rounded-lg bg-slate-950" />

        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5 text-[11px]">
          {summary.map(({ kind, floors: at }) => (
            <span key={kind} className="flex flex-wrap items-center gap-1">
              <span className="font-bold" style={{ color: STYLE[kind].color }}>{STYLE[kind].icon} {STYLE[kind].name}</span>
              {at.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setShown(id)}
                  className={`rounded px-1.5 py-0.5 ${id === shown ? "bg-slate-700 text-white" : "bg-slate-800 text-slate-300 hover:bg-slate-700"}`}
                >
                  {FLOOR_LABEL[id]}
                </button>
              ))}
            </span>
          ))}
        </div>
        {corpsePins.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
            {corpsePins.map((pin) => (
              <button key={pin.id} type="button" onClick={() => setShown(pin.floor)} className="rounded border border-rose-900 bg-rose-950/60 px-1.5 py-0.5 text-rose-200">
                💀 {pin.name} · {pin.place}{pin.reason === "report" ? " (신고)" : ""}
              </button>
            ))}
          </div>
        )}
        {killer && (
          <p className="mt-1.5 text-[11px] font-bold text-rose-300">🔴 살인마 전용: 빨간 점이 NPC의 실시간 위치입니다. 층 버튼 옆 숫자는 그 층의 NPC 수입니다. ({radar.length}명)</p>
        )}
        <p className="mt-1.5 text-[11px] text-slate-500">층 버튼을 눌러 다른 층과 야외를 볼 수 있습니다. 📍는 지금 내가 있는 층입니다. 다른 사람의 위치는 나오지 않습니다.</p>
      </div>
    </div>
  );
}

function smallDot(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, label: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x * SCALE, y * SCALE, 7 * K, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#cbd5e1";
  ctx.font = `${Math.round(18 * K)}px sans-serif`;
  ctx.fillText(label, x * SCALE + 11 * K, y * SCALE + 6 * K);
}

/** 시설 강조: 빛나는 큰 원 + 아이콘 + 이름표 */
function highlight(ctx: CanvasRenderingContext2D, mark: Mark) {
  const { color, icon } = STYLE[mark.kind];
  const cx = mark.x * SCALE;
  const cy = mark.y * SCALE;
  const k = K;
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, 4 * k, cx, cy, 44 * k);
  glow.addColorStop(0, `${color}cc`);
  glow.addColorStop(1, `${color}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 44 * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4 * k;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, 20 * k, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(cx, cy, 17 * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `${Math.round(20 * k)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(icon, cx, cy + 1);
  // 이름표 (원 아래, 화면 밖으로 나가지 않게)
  ctx.font = `bold ${Math.round(20 * k)}px sans-serif`;
  const h = 28 * k;
  const w = ctx.measureText(mark.label).width + 14 * k;
  const lx = Math.min(Math.max(cx - w / 2, 4), CANVAS_W - w - 4);
  const ly = cy + 26 * k + h > CANVAS_H ? cy - 26 * k - h : cy + 26 * k;
  ctx.fillStyle = "rgba(2,6,23,0.85)";
  ctx.fillRect(lx, ly, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2 * k;
  ctx.strokeRect(lx, ly, w, h);
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.fillText(mark.label, lx + 7 * k, ly + h / 2 + 1);
  ctx.restore();
}

function corpseMark(ctx: CanvasRenderingContext2D, pin: CorpsePinView) {
  const cx = pin.x * SCALE;
  const cy = pin.y * SCALE;
  ctx.save();
  ctx.strokeStyle = "#ef4444";
  ctx.lineWidth = 5 * K;
  const r = 11 * K;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy - r);
  ctx.lineTo(cx + r, cy + r);
  ctx.moveTo(cx + r, cy - r);
  ctx.lineTo(cx - r, cy + r);
  ctx.stroke();
  ctx.font = `bold ${Math.round(18 * K)}px sans-serif`;
  ctx.fillStyle = "#fecaca";
  ctx.textAlign = "center";
  ctx.fillText(`💀 ${pin.name}`, cx, cy - r - 6 * K);
  ctx.restore();
}

function npcDot(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.fillStyle = "#ef4444";
  ctx.strokeStyle = "#fff1f2";
  ctx.lineWidth = 2 * K;
  ctx.beginPath();
  ctx.arc(x * SCALE, y * SCALE, 8 * K, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function meDot(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const cx = x * SCALE;
  const cy = y * SCALE;
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#0ea5e9";
  ctx.lineWidth = 4 * K;
  ctx.beginPath();
  ctx.arc(cx, cy, 10 * K, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.font = `bold ${Math.round(20 * K)}px sans-serif`;
  ctx.fillStyle = "#7dd3fc";
  ctx.fillText("나", cx + 14 * K, cy + 7 * K);
  ctx.restore();
}
