import type { FloorId } from "./types";

export const WORLD_W = 2400;
export const WORLD_H = 1500;
export const PLAYER_RADIUS = 16;
export const INTERACT_RADIUS = 72;
export const ELEVATOR_WAIT_MS = 3000;
export const ELEVATOR_ALERT_RADIUS = 460;
export const PATROL_SPEED = 48;

export const FLOOR_LABEL: Record<FloorId, string> = {
  OUTDOOR: "외부",
  FLOOR_1: "1층",
  FLOOR_2: "2층",
  FLOOR_3: "3층",
  FLOOR_4: "4층",
  ROOFTOP: "옥상",
};

export const INDOOR_FLOORS: FloorId[] = ["FLOOR_1", "FLOOR_2", "FLOOR_3", "FLOOR_4", "ROOFTOP"];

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
  /** 출입문이 있는 벽: 방 위쪽 벽(top) 또는 아래쪽 벽(bottom). 없으면 벽 없는 야외 구역. */
  door?: "top" | "bottom";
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
  kind: "deduction" | "laundry" | "fuse" | "breaker" | "sink";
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
  muddy: boolean;
  rooms: Room[];
  walls: Wall[];
  portals: Portal[];
}

/** 이동을 막는 가구 (furniture.ts 가 등록). 시야는 막지 않는다. */
const SOLIDS: Partial<Record<FloorId, Wall[]>> = {};

export function registerSolids(floor: FloorId, walls: Wall[]): void {
  SOLIDS[floor] = walls;
}

export function solidsOf(floor: FloorId): Wall[] {
  return SOLIDS[floor] ?? [];
}

export interface SpawnPoint {
  floor: FloorId;
  x: number;
  y: number;
}

const T = 20;
export const WALL_T = T;
export const DOOR_WIDTH = 100;

function borderWalls(): Wall[] {
  return [
    { x: 0, y: 0, w: WORLD_W, h: 24 },
    { x: 0, y: WORLD_H - 24, w: WORLD_W, h: 24 },
    { x: 0, y: 0, w: 24, h: WORLD_H },
    { x: WORLD_W - 24, y: 0, w: 24, h: WORLD_H },
  ];
}

function openingWalls(x: number, y: number, w: number, h: number, open: "top" | "bottom"): Wall[] {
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

/** 실내 층 공통 구획: 위쪽 방 줄 / 복도 / 아래쪽 방 줄 */
export const TOP_ROW_Y = 24;
export const ROW_H = 476;
export const CORRIDOR_TOP = TOP_ROW_Y + ROW_H; // 500
export const BOTTOM_ROW_Y = 1000;
/** 엘리베이터 샤프트: 위쪽 방 줄 가운데, 문이 복도를 향한다 */
export const ELEVATOR_SHAFT: Wall = { x: 1130, y: TOP_ROW_Y, w: 140, h: ROW_H };

function indoorPortals(floor: FloorId): Portal[] {
  return [
    { id: `${floor}-left`, floor, kind: "left", x: 110, y: 750, label: "왼계" },
    { id: `${floor}-right`, floor, kind: "right", x: 2290, y: 750, label: "오계" },
    { id: `${floor}-elevator`, floor, kind: "elevator", x: 1200, y: CORRIDOR_TOP + 46, label: "엘베" },
  ];
}

function indoorZone(
  id: FloorId,
  bg: number,
  corridor: string,
  top: Room[],
  bottom: Room[],
  extraPortals: Portal[] = [],
): Zone {
  const walls = [...borderWalls(), { ...ELEVATOR_SHAFT }];
  for (const room of top) {
    room.door = "bottom";
    walls.push(...openingWalls(room.x, room.y, room.w, room.h, "bottom"));
  }
  for (const room of bottom) {
    room.door = "top";
    walls.push(...openingWalls(room.x, room.y, room.w, room.h, "top"));
  }
  return {
    id,
    bg,
    corridor,
    muddy: false,
    rooms: [...top, ...bottom],
    walls,
    portals: [...indoorPortals(id), ...extraPortals],
  };
}

/** 위쪽 방 줄: 엘리베이터 샤프트 양쪽으로 방 두 칸씩, 벽끼리 붙여 빈틈이 없다. */
function topRow(names: [string, string, string, string], colors: number[]): Room[] {
  const leftW = (ELEVATOR_SHAFT.x - 24) / 2; // 553
  const rightX = ELEVATOR_SHAFT.x + ELEVATOR_SHAFT.w;
  const xs = [24, 24 + leftW, rightX, rightX + leftW];
  return names.map((name, i) => room(name, xs[i], TOP_ROW_Y, leftW, ROW_H, colors[i]));
}

const room = (
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  flags: Partial<Pick<Room, "dusty" | "killerOnly" | "door">> = {},
): Room => ({ name, x, y, w, h, color, ...flags });

export const ZONES: Record<FloorId, Zone> = {
  OUTDOOR: {
    id: "OUTDOOR",
    bg: 0x0f1f19,
    corridor: "야외",
    muddy: true,
    rooms: [
      room("주차장 A", 40, 40, 680, 520, 0x1b2430),
      room("분수 광장", 760, 40, 880, 560, 0x142d24),
      room("주차장 B", 1680, 40, 680, 520, 0x1b2430),
      room("구내식당", 80, 940, 640, 500, 0x2b242c, { door: "top" }),
      room("경비실", 860, 940, 680, 500, 0x1e293b, { door: "top" }),
      room("커피숍", 1680, 940, 640, 500, 0x2b2520, { door: "top" }),
    ],
    walls: [
      ...borderWalls(),
      ...openingWalls(80, 940, 640, 500, "top"),
      ...openingWalls(860, 940, 680, 500, "top"),
      ...openingWalls(1680, 940, 640, 500, "top"),
    ],
    portals: [
      { id: "out-front", floor: "OUTDOOR", kind: "gate", x: 1200, y: 200, label: "정문", toFloor: "FLOOR_1", toX: 1080, toY: 1370 },
      { id: "out-back", floor: "OUTDOOR", kind: "gate", x: 2020, y: 200, label: "후문", toFloor: "FLOOR_1", toX: 1320, toY: 1370 },
    ],
  },
  FLOOR_1: indoorZone(
    "FLOOR_1",
    0x131b2e,
    "메인 로비",
    topRow(["101호", "102호", "103호", "104호"], [0x1f2b3d, 0x24293d, 0x1f2b3d, 0x24293d]),
    [
      room("공용 화장실", 24, BOTTOM_ROW_Y, 736, ROW_H, 0x1a2d3b),
      room("관리실", 1640, BOTTOM_ROW_Y, 736, ROW_H, 0x27233a),
    ],
    [
      { id: "f1-front", floor: "FLOOR_1", kind: "gate", x: 1080, y: 1420, label: "정문", toFloor: "OUTDOOR", toX: 1200, toY: 280 },
      { id: "f1-back", floor: "FLOOR_1", kind: "gate", x: 1320, y: 1420, label: "후문", toFloor: "OUTDOOR", toX: 2020, toY: 280 },
    ],
  ),
  FLOOR_2: indoorZone(
    "FLOOR_2",
    0x15192d,
    "중앙 라운지",
    topRow(["201호", "202호", "203호", "204호"], [0x26223a, 0x212742, 0x26223a, 0x212742]),
    [
      room("205호", 24, BOTTOM_ROW_Y, 776, ROW_H, 0x22293e),
      room("창고", 800, BOTTOM_ROW_Y, 800, ROW_H, 0x2c2820, { dusty: true }),
      room("206호", 1600, BOTTOM_ROW_Y, 776, ROW_H, 0x22293e),
    ],
  ),
  FLOOR_3: indoorZone(
    "FLOOR_3",
    0x141c2c,
    "복도",
    topRow(["301호", "302호", "303호", "304호"], [0x1e2c3d, 0x24293d, 0x1e2c3d, 0x24293d]),
    [
      room("305호", 24, BOTTOM_ROW_Y, 576, ROW_H, 0x24293d),
      room("세탁실", 600, BOTTOM_ROW_Y, 600, ROW_H, 0x192d3b),
      room("306호", 1200, BOTTOM_ROW_Y, 576, ROW_H, 0x24293d),
      room("의무실", 1776, BOTTOM_ROW_Y, 600, ROW_H, 0x163333),
    ],
  ),
  FLOOR_4: indoorZone(
    "FLOOR_4",
    0x17172b,
    "비상 통로",
    topRow(["401호", "402호", "403호", "404호"], [0x29233c, 0x232640, 0x29233c, 0x232640]),
    [
      room("405호", 24, BOTTOM_ROW_Y, 736, ROW_H, 0x26243b),
      room("자료실", 760, BOTTOM_ROW_Y, 880, ROW_H, 0x2b2538),
      room("406호", 1640, BOTTOM_ROW_Y, 736, ROW_H, 0x26243b),
    ],
  ),
  ROOFTOP: indoorZone(
    "ROOFTOP",
    0x101b29,
    "옥상 중앙",
    [
      room("501호 옥상 창고", 240, TOP_ROW_Y, 700, 456, 0x2b2720, { dusty: true }),
      room("504호 배전반", 1460, TOP_ROW_Y, 700, 456, 0x2a1f2d, { killerOnly: true }),
    ],
    [],
  ),
};


export const START_SPAWNS: SpawnPoint[] = [
  { floor: "OUTDOOR", x: 380, y: 300 },
  { floor: "OUTDOOR", x: 2000, y: 300 },
  { floor: "OUTDOOR", x: 400, y: 1180 },
  { floor: "OUTDOOR", x: 2000, y: 1180 },
  { floor: "FLOOR_1", x: 470, y: 260 },
  { floor: "FLOOR_1", x: 1460, y: 260 },
  { floor: "FLOOR_1", x: 1780, y: 1180 },
  { floor: "FLOOR_2", x: 460, y: 260 },
  { floor: "FLOOR_2", x: 1450, y: 260 },
  { floor: "FLOOR_2", x: 1200, y: 780 },
  { floor: "FLOOR_3", x: 460, y: 260 },
  { floor: "FLOOR_3", x: 1920, y: 260 },
  { floor: "FLOOR_3", x: 900, y: 780 },
  { floor: "FLOOR_4", x: 460, y: 260 },
  { floor: "FLOOR_4", x: 1920, y: 260 },
  { floor: "FLOOR_4", x: 1000, y: 1200 },
  { floor: "ROOFTOP", x: 1200, y: 800 },
  { floor: "ROOFTOP", x: 600, y: 780 },
];

export interface NpcDef {
  id: string;
  name: string;
  patrol: boolean;
  floor: FloorId;
  x: number;
  y: number;
  route?: SpawnPoint[];
}

export const NPCS: NpcDef[] = [
  { id: "n1", name: "식당 요리사", patrol: false, floor: "OUTDOOR", x: 400, y: 1220 },
  { id: "n2", name: "커피숍 바리스타", patrol: false, floor: "OUTDOOR", x: 1980, y: 1220 },
  { id: "n3", name: "주차장 관리원", patrol: false, floor: "OUTDOOR", x: 380, y: 280 },
  { id: "n4", name: "102호 입주민", patrol: false, floor: "FLOOR_1", x: 935, y: 250 },
  { id: "n5", name: "관리실 소장", patrol: false, floor: "FLOOR_1", x: 1960, y: 1310 },
  { id: "n6", name: "202호 투숙객", patrol: false, floor: "FLOOR_2", x: 940, y: 260 },
  { id: "n7", name: "205호 작가", patrol: false, floor: "FLOOR_2", x: 520, y: 1220 },
  { id: "n8", name: "의무실 간호사", patrol: false, floor: "FLOOR_3", x: 2040, y: 1220 },
  { id: "n9", name: "자료실 사서", patrol: false, floor: "FLOOR_4", x: 1200, y: 1280 },
  { id: "n10", name: "옥상 관리원", patrol: false, floor: "ROOFTOP", x: 1200, y: 900 },
  {
    id: "n11",
    name: "1·2층 순찰 경비",
    patrol: true,
    floor: "FLOOR_1",
    x: 160,
    y: 750,
    route: [
      { floor: "FLOOR_1", x: 160, y: 750 },
      { floor: "FLOOR_1", x: 2200, y: 750 },
      { floor: "FLOOR_2", x: 2200, y: 750 },
      { floor: "FLOOR_2", x: 160, y: 750 },
    ],
  },
  {
    id: "n12",
    name: "3·4층 순찰 직원",
    patrol: true,
    floor: "FLOOR_3",
    x: 160,
    y: 750,
    route: [
      { floor: "FLOOR_3", x: 160, y: 750 },
      { floor: "FLOOR_3", x: 2200, y: 750 },
      { floor: "FLOOR_4", x: 2200, y: 750 },
      { floor: "FLOOR_4", x: 160, y: 750 },
    ],
  },
];

export function lobbySpot(index: number): SpawnPoint {
  return { floor: "FLOOR_1", x: 860 + (index % 6) * 80, y: 760 };
}

export function drawSpawns(count: number): SpawnPoint[] {
  const copy = [...START_SPAWNS];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

export function adjacentFloors(floor: FloorId): FloorId[] {
  const index = INDOOR_FLOORS.indexOf(floor);
  if (index < 0) return [];
  const floors: FloorId[] = [];
  if (index > 0) floors.push(INDOOR_FLOORS[index - 1]);
  if (index < INDOOR_FLOORS.length - 1) floors.push(INDOOR_FLOORS[index + 1]);
  return floors;
}

export function findPortal(id: string): Portal | undefined {
  for (const zone of Object.values(ZONES)) {
    const portal = zone.portals.find((item) => item.id === id);
    if (portal) return portal;
  }
  return undefined;
}

export function nearestPortal(floor: FloorId, x: number, y: number): Portal | null {
  let best: Portal | null = null;
  let bestDist = INTERACT_RADIUS;
  for (const portal of ZONES[floor].portals) {
    const dist = Math.hypot(portal.x - x, portal.y - y);
    if (dist <= bestDist) {
      best = portal;
      bestDist = dist;
    }
  }
  return best;
}

export function contains(room: Room, x: number, y: number): boolean {
  return x >= room.x && x <= room.x + room.w && y >= room.y && y <= room.y + room.h;
}

/** 벽으로 둘러싸인 방(문 있는 방) 중 좌표를 포함하는 방. 폭탄·드라이아이스 방 단위 판정용 */
export function walledRoomAt(floor: FloorId, x: number, y: number): Room | undefined {
  return ZONES[floor].rooms.find((room) => room.door && contains(room, x, y));
}

export function zoneLabel(floor: FloorId, x: number, y: number): string {
  const portal = nearestPortal(floor, x, y);
  const head = FLOOR_LABEL[floor];
  if (portal && Math.hypot(portal.x - x, portal.y - y) <= 80) {
    if (portal.kind === "left") return `${head} · 왼쪽 비상계단`;
    if (portal.kind === "right") return `${head} · 오른쪽 비상계단`;
    if (portal.kind === "elevator") return `${head} · 엘리베이터`;
    return `${head} · ${portal.label}`;
  }
  const roomHit = ZONES[floor].rooms.find((room) => contains(room, x, y));
  if (roomHit) return `${head} · ${roomHit.name}`;
  return `${head} · ${ZONES[floor].corridor}`;
}

export function inDust(floor: FloorId, x: number, y: number): boolean {
  return ZONES[floor].rooms.some((room) => room.dusty && contains(room, x, y));
}

function circleHitsWall(x: number, y: number, radius: number, wall: Wall): boolean {
  const nearestX = Math.max(wall.x, Math.min(x, wall.x + wall.w));
  const nearestY = Math.max(wall.y, Math.min(y, wall.y + wall.h));
  const dx = x - nearestX;
  const dy = y - nearestY;
  return dx * dx + dy * dy < radius * radius;
}

export function circleHitsRect(x: number, y: number, radius: number, wall: Wall): boolean {
  return circleHitsWall(x, y, radius, wall);
}

function blocked(floor: FloorId, x: number, y: number, radius: number, allowKillerRoom: boolean, extra: Wall[]): boolean {
  const zone = ZONES[floor];
  if (zone.walls.some((wall) => circleHitsWall(x, y, radius, wall))) return true;
  if (SOLIDS[floor]?.some((wall) => circleHitsWall(x, y, radius, wall))) return true;
  if (extra.some((wall) => circleHitsWall(x, y, radius, wall))) return true;
  if (allowKillerRoom) return false;
  return zone.rooms.some((room) => room.killerOnly && contains(room, x, y));
}

export function moveBody(
  floor: FloorId,
  x: number,
  y: number,
  dx: number,
  dy: number,
  radius: number,
  allowKillerRoom: boolean,
  extra: Wall[] = [],
): { x: number; y: number } {
  // 안전장치: 이미 벽·가구에 겹쳐 있으면(도착 지점 배치 실수 등) 갇히지 않게 빠져나오는 이동은 허용한다.
  if (blocked(floor, x, y, radius, allowKillerRoom, extra)) {
    return { x: clamp(x + dx, radius, WORLD_W - radius), y: clamp(y + dy, radius, WORLD_H - radius) };
  }
  let nextX = clamp(x + dx, radius, WORLD_W - radius);
  if (blocked(floor, nextX, y, radius, allowKillerRoom, extra)) nextX = x;
  let nextY = clamp(y + dy, radius, WORLD_H - radius);
  if (blocked(floor, nextX, nextY, radius, allowKillerRoom, extra)) nextY = y;
  return { x: nextX, y: nextY };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
