import { MAX_PLAYERS, PLAYER_COLORS, lobbySpot, type MapId, type SpawnPoint } from "@mystery/shared";
import type { PlayerState } from "../schema/GameState";

/** 이만큼 가까우면 같은 자리로 본다 */
const TAKEN_PX = 40;

/** 아무도 쓰지 않는 옷 색 (나간 사람의 색은 다시 쓴다) */
export function freeColor(players: Iterable<PlayerState>): string {
  const used = new Set([...players].map((p) => p.color));
  return PLAYER_COLORS.find((color) => !used.has(color)) ?? PLAYER_COLORS[0];
}

/** 아무도 서 있지 않은 로비 자리 */
export function freeLobbySpot(players: Iterable<PlayerState>, mapId: MapId): SpawnPoint {
  const others = [...players];
  for (let i = 0; i < MAX_PLAYERS; i += 1) {
    const spot = lobbySpot(i, mapId);
    if (!others.some((p) => p.floor === spot.floor && Math.hypot(p.x - spot.x, p.y - spot.y) < TAKEN_PX)) return spot;
  }
  return lobbySpot(others.length, mapId);
}
