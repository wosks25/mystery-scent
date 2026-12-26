import type { RoomContext } from "./RoomContext";

/** 살인마 지도(비상도)에 보내는 NPC 실시간 위치. 지도를 연 살인마에게만 보낸다. */
export interface RadarNpc {
  id: string;
  floor: string;
  x: number;
  y: number;
}

export interface RadarMessage {
  to: string;
  npcs: RadarNpc[];
}

/** 0.5초마다 보낸다 (지도를 보는 동안만이라 부담이 작다). */
export const RADAR_EVERY_MS = 500;

/**
 * 지도를 열어 둔 살인마들에게 살아 있는 NPC 전원의 위치를 만든다.
 * 시민이 요청해도 서버가 살인마인지 확인하므로 정보가 새지 않는다.
 */
export function stepRadar(ctx: RoomContext, watchers: Set<string>, now: number, lastAt: { value: number }): RadarMessage[] {
  if (watchers.size === 0 || now - lastAt.value < RADAR_EVERY_MS) return [];
  lastAt.value = now;
  if (ctx.state.phase !== "PLAYING" && ctx.state.phase !== "DEDUCTION") return [];
  const npcs: RadarNpc[] = [];
  for (const [id, npc] of ctx.state.npcs) {
    if (npc.isAlive) npcs.push({ id, floor: npc.floor, x: Math.round(npc.x), y: Math.round(npc.y) });
  }
  const out: RadarMessage[] = [];
  for (const sessionId of watchers) {
    if (ctx.killers.get(sessionId) === true) out.push({ to: sessionId, npcs });
  }
  return out;
}
