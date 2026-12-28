import { CCTV_REFRESH_MS, INTERACT_RADIUS, LANDMARKS, MAPS, cctvCameras, isMapId, type CctvActor, type CctvFeed, type FloorId } from "@mystery/shared";
import type { PlayerState } from "../schema/GameState";
import { displayName, type RoomContext } from "./RoomContext";

/**
 * CCTV실: 관리실·행정실의 CCTV 모니터 앞에서 층을 고르면, 그 층 계단·엘리베이터 쪽 카메라 화면을
 * 0.3초마다 받는다. 모니터에서 멀어지거나 죽거나 게임이 끝나면 끊긴다. 정전 중에는 화면이 꺼진다.
 * 은신 중인 살인마는 카메라에도 찍히지 않는다.
 */
export type CctvWatchers = Map<string, FloorId>;

export interface CctvMessage {
  to: string;
  type: "cctv" | "cctvStop";
  payload: CctvFeed | { reason: string };
}

const WATCH_RANGE = INTERACT_RADIUS + 40;

export function nearCctv(player: PlayerState): boolean {
  return LANDMARKS.some((mark) => mark.kind === "cctv" && mark.floor === player.floor
    && Math.hypot(mark.x - player.x, mark.y - player.y) <= WATCH_RANGE);
}

/** 보기 시작·층 바꾸기. 문제가 있으면 이유 문자열 */
export function startCctv(ctx: RoomContext, watchers: CctvWatchers, player: PlayerState, floor: unknown): string | null {
  if (!player.isAlive) return "유령은 CCTV를 볼 수 없습니다.";
  if (ctx.state.phase !== "PLAYING" && ctx.state.phase !== "DEDUCTION") return "게임 중에만 볼 수 있습니다.";
  if (!nearCctv(player)) return "CCTV 모니터 앞에 서야 합니다.";
  const floors = MAPS[isMapId(ctx.state.mapId) ? ctx.state.mapId : "MANSION"].floors;
  if (typeof floor !== "string" || !floors.includes(floor as FloorId)) return "이 맵에 없는 층입니다.";
  watchers.set(player.sessionId, floor as FloorId);
  return null;
}

function feedFor(ctx: RoomContext, floor: FloorId, now: number): CctvFeed {
  if (ctx.state.blackout) return { floor, off: true, cams: [] };
  const cams = cctvCameras(floor).map((cam) => {
    const inside = (x: number, y: number) => x >= cam.x && x <= cam.x + cam.w && y >= cam.y && y <= cam.y + cam.h;
    const actors: CctvActor[] = [];
    for (const p of ctx.state.players.values()) {
      if (!p.isAlive || p.floor !== floor || !inside(p.x, p.y)) continue;
      if ((ctx.stealthUntil.get(p.sessionId) ?? 0) > now) continue;
      actors.push({ kind: "player", x: Math.round(p.x), y: Math.round(p.y), name: displayName(p), color: p.color });
    }
    for (const npc of ctx.state.npcs.values()) {
      if (npc.isAlive && npc.floor === floor && inside(npc.x, npc.y)) actors.push({ kind: "npc", x: Math.round(npc.x), y: Math.round(npc.y), name: npc.name });
    }
    for (const corpse of ctx.state.corpses.values()) {
      if (corpse.floor === floor && inside(corpse.x, corpse.y)) actors.push({ kind: "corpse", x: Math.round(corpse.x), y: Math.round(corpse.y), name: corpse.name });
    }
    return { ...cam, actors };
  });
  return { floor, off: false, cams };
}

export function stepCctv(ctx: RoomContext, watchers: CctvWatchers, now: number, lastAt: { value: number }): CctvMessage[] {
  if (watchers.size === 0 || now - lastAt.value < CCTV_REFRESH_MS) return [];
  lastAt.value = now;
  const out: CctvMessage[] = [];
  const playing = ctx.state.phase === "PLAYING" || ctx.state.phase === "DEDUCTION";
  for (const [sessionId, floor] of watchers) {
    const player = ctx.state.players.get(sessionId);
    if (!player || !player.isAlive || !playing || !nearCctv(player)) {
      watchers.delete(sessionId);
      out.push({ to: sessionId, type: "cctvStop", payload: { reason: "CCTV 모니터에서 벗어났습니다." } });
      continue;
    }
    out.push({ to: sessionId, type: "cctv", payload: feedFor(ctx, floor, now) });
  }
  return out;
}
