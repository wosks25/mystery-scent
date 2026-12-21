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
  x: number;
  y: number;
  label: string;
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

function indoorPortals(floor: FloorId): Portal[] {
  return [
    { id: `${floor}-left`, floor, kind: "left", x: 150, y: 750, label: "왼계" },
    { id: `${floor}-right`, floor, kind: "right", x: 2250, y: 750, label: "오계" },
    { id: `${floor}-elevator`, floor, kind: "elevator", x: 1200, y: 700, label: "엘베" },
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
  const walls = borderWalls();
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
      { id: "out-front", floor: "OUTDOOR", kind: "gate", x: 1200, y: 200, label: "정문", toFloor: "FLOOR_1", toX: 1200, toY: 1280 },
      { id: "out-back", floor: "OUTDOOR", kind: "gate", x: 2020, y: 200, label: "후문", toFloor: "FLOOR_1", toX: 1400, toY: 1280 },
    ],
  },
  FLOOR_1: indoorZone(
    "FLOOR_1",
    0x131b2e,
    "메인 로비",
    [
      room("101호", 260, 40, 430, 460, 0x1f2b3d),
      room("102호", 720, 40, 430, 460, 0x24293d),
      room("103호", 1250, 40, 430, 460, 0x1f2b3d),
      room("104호", 1710, 40, 430, 460, 0x24293d),
    ],
    [
      room("공용 화장실", 260, 1000, 560, 460, 0x1a2d3b),
      room("관리실", 1580, 1000, 560, 460, 0x27233a),
    ],
    [
      { id: "f1-front", floor: "FLOOR_1", kind: "gate", x: 1200, y: 1280, label: "정문", toFloor: "OUTDOOR", toX: 1200, toY: 280 },
      { id: "f1-back", floor: "FLOOR_1", kind: "gate", x: 1400, y: 1280, label: "후문", toFloor: "OUTDOOR", toX: 2020, toY: 280 },
    ],
  ),
  FLOOR_2: indoorZone(
    "FLOOR_2",
    0x15192d,
    "중앙 라운지",
    [
      room("201호", 240, 40, 450, 460, 0x26223a),
      room("202호", 720, 40, 450, 460, 0x212742),
      room("203호", 1230, 40, 450, 460, 0x26223a),
      room("204호", 1710, 40, 450, 460, 0x212742),
    ],
    [
      room("205호", 240, 1000, 580, 460, 0x22293e),
      room("창고", 900, 1000, 600, 460, 0x2c2820, { dusty: true }),
      room("206호", 1580, 1000, 580, 460, 0x22293e),
    ],
  ),
  FLOOR_3: indoorZone(
    "FLOOR_3",
    0x141c2c,
    "복도",
    [
      room("301호", 240, 40, 450, 460, 0x1e2c3d),
      room("302호", 720, 40, 450, 460, 0x24293d),
      room("303호", 1230, 40, 450, 460, 0x1e2c3d),
      room("304호", 1710, 40, 450, 460, 0x24293d),
    ],
    [
      room("305호", 80, 1000, 500, 460, 0x24293d),
      room("세탁실", 620, 1000, 560, 460, 0x192d3b),
      room("306호", 1220, 1000, 500, 460, 0x24293d),
      room("의무실", 1760, 1000, 560, 460, 0x163333),
    ],
  ),
  FLOOR_4: indoorZone(
    "FLOOR_4",
    0x17172b,
    "비상 통로",
    [
      room("401호", 240, 40, 450, 460, 0x29233c),
      room("402호", 720, 40, 450, 460, 0x232640),
      room("403호", 1230, 40, 450, 460, 0x29233c),
      room("404호", 1710, 40, 450, 460, 0x232640),
    ],
    [
      room("405호", 240, 1000, 500, 460, 0x26243b),
      room("자료실", 780, 1000, 720, 460, 0x2b2538),
      room("406호", 1540, 1000, 620, 460, 0x26243b),
    ],
  ),
  ROOFTOP: indoorZone(
    "ROOFTOP",
    0x101b29,
    "옥상 중앙",
    [
      room("501호 옥상 창고", 280, 60, 660, 420, 0x2b2720, { dusty: true }),
      room("504호 배전반", 1460, 60, 660, 420, 0x2a1f2d, { killerOnly: true }),
    ],
    [],
  ),
};

export const LANDMARKS: Landmark[] = [
  { id: "deduction", floor: "FLOOR_1", kind: "deduction", x: 1200, y: 780, label: "추리대" },
  { id: "laundry", floor: "FLOOR_3", kind: "laundry", x: 900, y: 1240, label: "세탁기" },
  { id: "fuse", floor: "ROOFTOP", kind: "fuse", x: 1790, y: 250, label: "배전반" },
  { id: "breaker", floor: "FLOOR_1", kind: "breaker", x: 1700, y: 1100, label: "차단기" },
  { id: "sink", floor: "FLOOR_1", kind: "sink", x: 1700, y: 1380, label: "관리실 세면대" },
];

export const START_SPAWNS: SpawnPoint[] = [
  { floor: "OUTDOOR", x: 380, y: 300 },
  { floor: "OUTDOOR", x: 2000, y: 300 },
  { floor: "OUTDOOR", x: 400, y: 1180 },
  { floor: "OUTDOOR", x: 2000, y: 1180 },
  { floor: "FLOOR_1", x: 470, y: 260 },
  { floor: "FLOOR_1", x: 1460, y: 260 },
  { floor: "FLOOR_1", x: 1860, y: 1220 },
  { floor: "FLOOR_2", x: 460, y: 260 },
  { floor: "FLOOR_2", x: 1450, y: 260 },
  { floor: "FLOOR_2", x: 1200, y: 780 },
  { floor: "FLOOR_3", x: 460, y: 260 },
  { floor: "FLOOR_3", x: 1920, y: 260 },
  { floor: "FLOOR_3", x: 900, y: 780 },
  { floor: "FLOOR_4", x: 460, y: 260 },
  { floor: "FLOOR_4", x: 1920, y: 260 },
  { floor: "FLOOR_4", x: 1100, y: 1220 },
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
  { id: "n5", name: "관리실 소장", patrol: false, floor: "FLOOR_1", x: 1860, y: 1220 },
  { id: "n6", name: "202호 투숙객", patrol: false, floor: "FLOOR_2", x: 940, y: 260 },
  { id: "n7", name: "205호 작가", patrol: false, floor: "FLOOR_2", x: 520, y: 1220 },
  { id: "n8", name: "의무실 간호사", patrol: false, floor: "FLOOR_3", x: 2040, y: 1220 },
  { id: "n9", name: "자료실 사서", patrol: false, floor: "FLOOR_4", x: 1140, y: 1220 },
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
  let nextX = clamp(x + dx, radius, WORLD_W - radius);
  if (blocked(floor, nextX, y, radius, allowKillerRoom, extra)) nextX = x;
  let nextY = clamp(y + dy, radius, WORLD_H - radius);
  if (blocked(floor, nextX, nextY, radius, allowKillerRoom, extra)) nextY = y;
  return { x: nextX, y: nextY };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
