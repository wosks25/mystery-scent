import type { PlaceKind } from "./investigationTexts";
import type { FloorId } from "./types";

/**
 * 맵 공용 도구: 층(Zone) 데이터의 형태와 벽·방을 만드는 함수.
 * 맵 데이터 파일(world.ts 의 현재 맵, maps/*.ts 의 원작 계승 맵)이 함께 쓴다.
 */
export const WORLD_W = 2400;
export const WORLD_H = 1500;

export interface Wall {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Room {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: number;
  dusty?: boolean;
  killerOnly?: boolean;
  /** 출입문이 있는 벽: 방 위쪽 벽(top) 또는 아래쪽 벽(bottom). 없으면 벽 없는 구역(야외·홀). */
  door?: "top" | "bottom";
  /** 벽 없이 복도와 이어진 구역(로비 홀 등). 방 줄 안에 있어도 벽을 세우지 않는다. */
  open?: boolean;
  /** 돋보기 장소 유형을 직접 정할 때 (없으면 방 이름으로 자동 분류) */
  placeKind?: PlaceKind;
}

export interface Portal {
  id: string;
  floor: FloorId;
  kind: "left" | "right" | "elevator" | "gate";
  x: number;
  y: number;
  label: string;
  toFloor?: FloorId;
  toX?: number;
  toY?: number;
}

export interface Landmark {
  id: string;
  floor: FloorId;
  kind: "deduction" | "laundry" | "fuse" | "breaker" | "sink" | "cctv";
  /** 서는 위치(상호작용 지점) */
  x: number;
  y: number;
  label: string;
  /** 붙어 있는 가구 id (furniture.ts). 없으면 단독 시설(추리대) */
  furniture?: string;
}

export interface Zone {
  id: FloorId;
  bg: number;
  corridor: string;
  /** 야외: 흙이 묻고, 옷이 빨리 마르고, 저격 확률이 야외 기준 */
  muddy: boolean;
  rooms: Room[];
  walls: Wall[];
  portals: Portal[];
  /** 물(바다 등): 이동은 막고 시야는 막지 않는다 */
  water?: Wall[];
  /** 복도·바깥 바닥 그림 (client assets 의 floor_*) */
  floorTexture?: string;
}

export interface SpawnPoint {
  floor: FloorId;
  x: number;
  y: number;
}

const T = 20;
export const WALL_T = T;
export const DOOR_WIDTH = 100;

export function borderWalls(): Wall[] {
  return [
    { x: 0, y: 0, w: WORLD_W, h: 24 },
    { x: 0, y: WORLD_H - 24, w: WORLD_W, h: 24 },
    { x: 0, y: 0, w: 24, h: WORLD_H },
    { x: WORLD_W - 24, y: 0, w: 24, h: WORLD_H },
  ];
}

export function openingWalls(x: number, y: number, w: number, h: number, open: "top" | "bottom"): Wall[] {
  const door = DOOR_WIDTH;
  const mid = x + w / 2;
  const leftW = mid - door / 2 - x;
  const rightX = mid + door / 2;
  const rightW = x + w - rightX;
  const walls: Wall[] = [
    { x, y, w: T, h },
    { x: x + w - T, y, w: T, h },
  ];
  if (open === "bottom") {
    walls.push({ x, y, w, h: T }, { x, y: y + h - T, w: leftW, h: T }, { x: rightX, y: y + h - T, w: rightW, h: T });
  } else {
    walls.push({ x, y: y + h - T, w, h: T }, { x, y, w: leftW, h: T }, { x: rightX, y, w: rightW, h: T });
  }
  return walls.filter((wall) => wall.w > 1 && wall.h > 1);
}


export const room = (
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  flags: Partial<Pick<Room, "dusty" | "killerOnly" | "door" | "open">> = {},
): Room => ({ name, x, y, w, h, color, ...flags });

/** 실내 층 공통 구획: 위쪽 방 줄 / 복도 / 아래쪽 방 줄 */
export const TOP_ROW_Y = 24;
export const ROW_H = 476;
export const CORRIDOR_TOP = TOP_ROW_Y + ROW_H; // 500
export const BOTTOM_ROW_Y = 1000;

export interface RowSlot {
  name: string;
  /** 차지하는 칸 수 (기본 1) */
  span?: number;
  color?: number;
  open?: boolean;
  dusty?: boolean;
  killerOnly?: boolean;
}

/** 방 줄 하나: 왼쪽 벽(24)부터 오른쪽 벽(2376)까지 칸을 나눠 벽끼리 붙인다. 빈틈이 없다. */
export function row(slots: RowSlot[], y: number, h: number, defaultColor: number): Room[] {
  const units = slots.reduce((sum, slot) => sum + (slot.span ?? 1), 0);
  const unit = (WORLD_W - 48) / units;
  let x = 24;
  return slots.map((slot, index) => {
    // 마지막 칸은 오른쪽 벽까지 꽉 채운다 (반올림 오차로 틈이 생기지 않게)
    const w = index === slots.length - 1 ? WORLD_W - 24 - x : Math.round(unit * (slot.span ?? 1));
    const made = room(slot.name, x, y, w, h, slot.color ?? defaultColor, { open: slot.open, dusty: slot.dusty, killerOnly: slot.killerOnly });
    x += w;
    return made;
  });
}

/**
 * 실내 층: 위·아래 방 줄 사이에 복도가 있고, 양 끝에 비상계단.
 * 위쪽 줄 방은 아래 벽에, 아래쪽 줄 방은 위 벽에 문이 있다. open 방은 벽 없이 복도와 이어진다.
 */
export function buildIndoor(opts: {
  id: FloorId;
  bg: number;
  corridor: string;
  top: Room[];
  bottom: Room[];
  stairs?: boolean;
  extraWalls?: Wall[];
  extraPortals?: Portal[];
  floorTexture?: string;
  stairY?: number;
}): Zone {
  const walls = [...borderWalls(), ...(opts.extraWalls ?? [])];
  for (const item of opts.top) {
    if (item.open) continue;
    item.door = "bottom";
    walls.push(...openingWalls(item.x, item.y, item.w, item.h, "bottom"));
  }
  for (const item of opts.bottom) {
    if (item.open) continue;
    item.door = "top";
    walls.push(...openingWalls(item.x, item.y, item.w, item.h, "top"));
  }
  const portals: Portal[] = [];
  if (opts.stairs !== false) {
    const y = opts.stairY ?? 750;
    portals.push(
      { id: `${opts.id}-left`, floor: opts.id, kind: "left", x: 110, y, label: "왼계" },
      { id: `${opts.id}-right`, floor: opts.id, kind: "right", x: 2290, y, label: "오계" },
    );
  }
  return {
    id: opts.id,
    bg: opts.bg,
    corridor: opts.corridor,
    muddy: false,
    rooms: [...opts.top, ...opts.bottom],
    walls,
    portals: [...portals, ...(opts.extraPortals ?? [])],
    floorTexture: opts.floorTexture,
  };
}

export interface NpcDef {
  id: string;
  name: string;
  /** 겉모습(남·여 그림)과 시체 그림에 쓴다 */
  gender: "MALE" | "FEMALE";
  patrol: boolean;
  floor: FloorId;
  x: number;
  y: number;
  route?: SpawnPoint[];
}
