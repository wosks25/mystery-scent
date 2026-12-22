import {
  AUTO_DOOR_CLOSE_MS,
  DOORS,
  PLAYER_RADIUS,
  circleHitsRect,
  doorMoveBlockers,
  doorSightBlockers,
  nearDoor,
  type FloorId,
  type Wall,
} from "@mystery/shared";
import { DoorState, type GameState } from "../schema/GameState";

/** 모든 문은 닫힌 상태로 시작한다. */
export function initDoors(state: GameState, floors?: readonly string[]): void {
  state.doors.clear();
  for (const def of DOORS) {
    if (floors && !floors.includes(def.floor)) continue;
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

/**
 * 자동문: 살아 있는 사람이 가까이 오면 열리고, 아무도 없게 된 뒤 잠시 후 닫힌다.
 * 문틈에 사람(플레이어·NPC)이 있으면 닫지 않는다. 유령은 문을 열지 않는다(대신 문을 통과한다).
 */
export function stepAutoDoors(state: GameState, now: number, lastNear: Map<string, number>): void {
  for (const def of DOORS) {
    const door = state.doors.get(def.id);
    if (!door) continue;
    let someoneNear = false;
    for (const p of state.players.values()) {
      if (p.isAlive && p.floor === def.floor && nearDoor(def, p.x, p.y)) {
        someoneNear = true;
        break;
      }
    }
    if (someoneNear) {
      lastNear.set(def.id, now);
      if (!door.open) door.open = true;
      continue;
    }
    if (!door.open || now - (lastNear.get(def.id) ?? 0) < AUTO_DOOR_CLOSE_MS) continue;
    if (bodyInDoorway(state, def.floor, def.closed)) continue;
    door.open = false;
  }
}

/**
 * 플레이어가 보낸 위치 근처 문을 미리 연다. 클라이언트는 같은 반경에서 문이 열린다고 보고 먼저 움직이므로,
 * 서버도 이동 검사 전에 열어 두어야 문 앞에서 막혀 되돌려지지 않는다.
 */
export function openDoorsNear(state: GameState, floor: string, x: number, y: number, now: number, lastNear: Map<string, number>): void {
  for (const def of DOORS) {
    if (def.floor !== floor || !nearDoor(def, x, y)) continue;
    const door = state.doors.get(def.id);
    if (!door) continue;
    door.open = true;
    lastNear.set(def.id, now);
  }
}

function bodyInDoorway(state: GameState, floor: string, rect: Wall): boolean {
  for (const p of state.players.values()) {
    if (p.isAlive && p.floor === floor && circleHitsRect(p.x, p.y, PLAYER_RADIUS, rect)) return true;
  }
  for (const n of state.npcs.values()) {
    if (n.isAlive && n.floor === floor && circleHitsRect(n.x, n.y, PLAYER_RADIUS, rect)) return true;
  }
  return false;
}
