import type { FloorId } from "./types";
import { WORLD_H, WORLD_W, ZONES } from "./world";

/** CCTV 카메라 한 대: 그 층의 사각형 구역을 비춘다 */
export interface CctvCamera {
  id: string;
  floor: FloorId;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 카메라 한 대가 비추는 넓이 (계단·엘리베이터를 가운데에 두고 복도 일부까지) */
export const CCTV_VIEW_W = 640;
export const CCTV_VIEW_H = 440;
/** 화면 갱신 간격 */
export const CCTV_REFRESH_MS = 300;

const PORTAL_LABEL: Record<string, string> = { left: "왼쪽 계단", right: "오른쪽 계단", elevator: "엘리베이터" };

/**
 * 층마다 계단·엘리베이터·출입구 쪽을 비추는 카메라 (어몽어스 감시실처럼 복도와 계단 앞).
 * 층의 통로(portal)에서 자동으로 만든다.
 */
export function cctvCameras(floor: FloorId): CctvCamera[] {
  const zone = ZONES[floor];
  if (!zone) return [];
  return zone.portals.slice(0, 4).map((portal) => {
    const x = Math.min(Math.max(portal.x - CCTV_VIEW_W / 2, 0), WORLD_W - CCTV_VIEW_W);
    const y = Math.min(Math.max(portal.y - CCTV_VIEW_H / 2, 0), WORLD_H - CCTV_VIEW_H);
    return { id: `${floor}:${portal.id}`, floor, label: PORTAL_LABEL[portal.kind] ?? portal.label, x, y, w: CCTV_VIEW_W, h: CCTV_VIEW_H };
  });
}

/** CCTV 화면에 보이는 것 */
export interface CctvActor {
  kind: "player" | "npc" | "corpse";
  x: number;
  y: number;
  name: string;
  color?: string;
}

export interface CctvFeed {
  floor: FloorId;
  /** 정전이면 화면이 꺼진다 */
  off: boolean;
  cams: Array<CctvCamera & { actors: CctvActor[] }>;
}
