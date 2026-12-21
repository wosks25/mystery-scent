import {
  DOORS,
  INTERACT_RADIUS,
  PLAYER_RADIUS,
  circleHitsRect,
  doorMoveBlockers,
  doorSightBlockers,
  findDoor,
  type FloorId,
  type Wall,
} from "@mystery/shared";
import { DoorState, type GameState, type PlayerState } from "../schema/GameState";

/** 모든 문은 닫힌 상태로 시작한다. */
export function initDoors(state: GameState): void {
  state.doors.clear();
  for (const def of DOORS) {
    const door = new DoorState();
    door.id = def.id;
    door.open = false;
    state.doors.set(def.id, door);
  }
}

function lookup(state: GameState) {
  return (id: string) => state.doors.get(id)?.open === true;
}

export function moveBlockers(state: GameState, floor: FloorId): Wall[] {
  return doorMoveBlockers(floor, lookup(state));
}

/** 서버 시야·사선 판정용 차단물 (닫힌 문 + 열린 문짝) */
export function sightBlockers(state: GameState, floor: string): Wall[] {
  return doorSightBlockers(floor as FloorId, lookup(state));
}

export function toggleDoor(state: GameState, player: PlayerState, doorId: unknown): string | null {
  if (!player.isAlive) return "유령은 문을 열 수 없습니다.";
  const def = typeof doorId === "string" ? findDoor(doorId) : undefined;
  const door = def ? state.doors.get(def.id) : undefined;
  if (!def || !door || def.floor !== player.floor) return "문이 없습니다.";
  if (Math.hypot(def.cx - player.x, def.cy - player.y) > INTERACT_RADIUS) return "문에 더 가까이 가야 합니다.";
  if (door.open) {
    for (const p of state.players.values()) {
      if (p.isAlive && p.floor === def.floor && circleHitsRect(p.x, p.y, PLAYER_RADIUS, def.closed)) {
        return "문틈에 사람이 있어 닫을 수 없습니다.";
      }
    }
    for (const n of state.npcs.values()) {
      if (n.isAlive && n.floor === def.floor && circleHitsRect(n.x, n.y, PLAYER_RADIUS, def.closed)) {
        return "문틈에 사람이 있어 닫을 수 없습니다.";
      }
    }
  }
  door.open = !door.open;
  return null;
}
