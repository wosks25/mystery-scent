import type { FloorId } from "./types";
import { ZONES, type Wall } from "./world";

/** 플레이어 시야 반경(px). 벽은 시야를 완전히 가린다. */
export const VISION_RADIUS = 320;
/** 정전 중 실내(1~4층) 시야 반경 */
export const BLACKOUT_VISION_RADIUS = 80;
/** 정전되면 어두워지는 실내 층 (세 맵 모두). 한 판에는 한 맵만 쓰므로 섞이지 않는다. */
export const BLACKOUT_FLOORS: FloorId[] = ["FLOOR_1", "FLOOR_2", "FLOOR_3", "FLOOR_4", "H_F1", "H_F2", "H_F3", "H_SHIP", "S_F1", "S_F2", "S_F3", "S_F4"];

export interface VisionPoint {
  x: number;
  y: number;
}

interface Segment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

const segmentCache = new Map<FloorId, Segment[]>();

function rectSegments(list: Segment[], w: Wall): void {
  const x2 = w.x + w.w;
  const y2 = w.y + w.h;
  list.push(
    { ax: w.x, ay: w.y, bx: x2, by: w.y },
    { ax: x2, ay: w.y, bx: x2, by: y2 },
    { ax: x2, ay: y2, bx: w.x, by: y2 },
    { ax: w.x, ay: y2, bx: w.x, by: w.y },
  );
}

function wallSegments(floor: FloorId): Segment[] {
  const cached = segmentCache.get(floor);
  if (cached) return cached;
  const list: Segment[] = [];
  for (const w of ZONES[floor].walls) rectSegments(list, w);
  segmentCache.set(floor, list);
  return list;
}

/** extra: 문처럼 상태에 따라 바뀌는 추가 차단물 */
function nearbySegments(floor: FloorId, x: number, y: number, radius: number, extra: Wall[] = []): Segment[] {
  let all = wallSegments(floor);
  if (extra.length > 0) {
    all = [...all];
    for (const w of extra) rectSegments(all, w);
  }
  return all.filter(
    (s) =>
      Math.max(s.ax, s.bx) >= x - radius &&
      Math.min(s.ax, s.bx) <= x + radius &&
      Math.max(s.ay, s.by) >= y - radius &&
      Math.min(s.ay, s.by) <= y + radius,
  );
}

/** 광선 (ox,oy)+(dx,dy)*t 와 선분의 교차 t. 교차하지 않으면 Infinity. */
function rayHit(ox: number, oy: number, dx: number, dy: number, s: Segment): number {
  const ex = s.bx - s.ax;
  const ey = s.by - s.ay;
  const denom = dx * ey - dy * ex;
  if (Math.abs(denom) < 1e-9) return Infinity;
  const t = ((s.ax - ox) * ey - (s.ay - oy) * ex) / denom;
  const u = ((s.ax - ox) * dy - (s.ay - oy) * dx) / denom;
  if (t < 0 || u < 0 || u > 1) return Infinity;
  return t;
}

/** 벽에 막히는 시야 다각형(각도순 꼭짓점). */
export function visibilityPolygon(
  floor: FloorId,
  x: number,
  y: number,
  radius = VISION_RADIUS,
  extra: Wall[] = [],
): VisionPoint[] {
  const segs = nearbySegments(floor, x, y, radius, extra);
  const angles: number[] = [];
  const RING = 96;
  for (let i = 0; i < RING; i += 1) angles.push((i / RING) * Math.PI * 2 - Math.PI);
  for (const s of segs) {
    for (const [px, py] of [[s.ax, s.ay], [s.bx, s.by]] as const) {
      if (Math.hypot(px - x, py - y) > radius * 1.05) continue;
      const a = Math.atan2(py - y, px - x);
      angles.push(a - 0.0004, a, a + 0.0004);
    }
  }
  angles.sort((p, q) => p - q);
  const points: VisionPoint[] = [];
  for (const a of angles) {
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let t = radius;
    for (const s of segs) {
      const hit = rayHit(x, y, dx, dy, s);
      if (hit < t) t = hit;
    }
    points.push({ x: x + dx * t, y: y + dy * t });
  }
  return points;
}

export function pointInPolygon(poly: VisionPoint[], px: number, py: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > py !== b.y > py && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** 두 점 사이를 벽이 가로막는지 검사한다. (서버 사격·조사 판정용) */
export function hasLineOfSight(
  floor: FloorId,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  extra: Wall[] = [],
): boolean {
  const dist = Math.hypot(bx - ax, by - ay);
  if (dist < 1e-6) return true;
  const dx = (bx - ax) / dist;
  const dy = (by - ay) / dist;
  for (const s of nearbySegments(floor, (ax + bx) / 2, (ay + by) / 2, dist / 2 + 1, extra)) {
    if (rayHit(ax, ay, dx, dy, s) < dist) return false;
  }
  return true;
}
