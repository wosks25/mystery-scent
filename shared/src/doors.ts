import type { FloorId } from "./types";
import { DOOR_WIDTH, FLOOR_LABEL, WALL_T, ZONES, type Wall } from "./world";

/** 문짝 두께(열렸을 때) */
const LEAF_T = 8;
/** 자동문: 살아 있는 사람이 문 중심에서 이 거리 안에 오면 열린다. */
export const AUTO_DOOR_RADIUS = 84;
/** 자동문: 아무도 없게 된 뒤 이만큼 지나면 닫힌다. */
export const AUTO_DOOR_CLOSE_MS = 700;

export interface DoorDef {
  id: string;
  floor: FloorId;
  roomName: string;
  label: string;
  /** 닫힌 문: 출입구를 가득 막는 사각형 */
  closed: Wall;
  /** 열린 문: 왼쪽 경첩에서 방 안쪽으로 90도 젖혀진 문짝 */
  open: Wall;
  cx: number;
  cy: number;
}

function buildDoors(): DoorDef[] {
  const list: DoorDef[] = [];
  for (const zone of Object.values(ZONES)) {
    for (const room of zone.rooms) {
      if (!room.door) continue;
      const x0 = room.x + room.w / 2 - DOOR_WIDTH / 2;
      const y0 = room.door === "bottom" ? room.y + room.h - WALL_T : room.y;
      const closed: Wall = { x: x0, y: y0, w: DOOR_WIDTH, h: WALL_T };
      const open: Wall = room.door === "bottom"
        ? { x: x0, y: y0 + WALL_T - DOOR_WIDTH, w: LEAF_T, h: DOOR_WIDTH }
        : { x: x0, y: y0, w: LEAF_T, h: DOOR_WIDTH };
      list.push({
        id: `door:${zone.id}:${room.name}`,
        floor: zone.id,
        roomName: room.name,
        label: `${FLOOR_LABEL[zone.id]} ${room.name} 문`,
        closed,
        open,
        cx: x0 + DOOR_WIDTH / 2,
        cy: y0 + WALL_T / 2,
      });
    }
  }
  return list;
}

export const DOORS: DoorDef[] = buildDoors();
const DOOR_BY_ID = new Map(DOORS.map((door) => [door.id, door]));

export function findDoor(id: string): DoorDef | undefined {
  return DOOR_BY_ID.get(id);
}

export type DoorOpenLookup = (doorId: string) => boolean;

/** 자동문 반경 안인지 (문 중심 기준) */
export function nearDoor(door: DoorDef, x: number, y: number): boolean {
  return Math.hypot(door.cx - x, door.cy - y) <= AUTO_DOOR_RADIUS;
}

/** 닫힌 문만 이동을 막는다. (열린 문짝은 끼임 방지를 위해 통과 가능) */
export function doorMoveBlockers(floor: FloorId, isOpen: DoorOpenLookup): Wall[] {
  return DOORS.filter((d) => d.floor === floor && !isOpen(d.id)).map((d) => d.closed);
}

/** 벽과 맞닿은 이음새로 광선이 새지 않게 양옆 벽에 살짝 겹친다. */
const SEAM = 2;

/** 닫힌 문은 출입구 전체를, 열린 문은 젖혀진 문짝을 시야 차단물로 쓴다. */
export function doorSightBlockers(floor: FloorId, isOpen: DoorOpenLookup): Wall[] {
  return DOORS.filter((d) => d.floor === floor).map((d) => {
    if (isOpen(d.id)) return d.open;
    return { x: d.closed.x - SEAM, y: d.closed.y, w: d.closed.w + SEAM * 2, h: d.closed.h };
  });
}
