import type { ItemId } from "../items";
import type { FloorId } from "../types";
import { at, guestRoom, inRoom, P, restroom, smallGuestRoom, type FurnitureDef, type Place } from "../furnitureKit";
import {
  BOTTOM_ROW_Y,
  ROW_H,
  TOP_ROW_Y,
  borderWalls,
  buildIndoor,
  room,
  row,
  type Landmark,
  type NpcDef,
  type Room,
  type SpawnPoint,
  type Wall,
  type Zone,
} from "../zonekit";

/**
 * 향수 계승 맵: 바닷가 3층 펜션 + 해변(숲·모래사장·선착장) + 정박한 여객선.
 * 방 배치·파밍 지점·시설 위치는 원작 「추리게임: 향수 2.0」의 구조를 따르고, NPC 이름과 대사는 새로 썼다.
 * 펜션 층마다 위쪽 5칸 · 로비 복도 · 아래쪽 5칸(가운데는 벽 없는 로비 휴게 공간), 양 끝 비상계단, 엘리베이터 없음.
 */

const GUEST = 0x24293d;
const WC = 0x1a2d3b;
const LOUNGE = 0x1d2433;

function pensionFloor(id: FloorId, corridor: string, top: Room[], bottom: Room[], portals: Zone["portals"] = []): Zone {
  return buildIndoor({ id, bg: 0x15192d, corridor, top, bottom, floorTexture: "floor_hall", extraPortals: portals });
}

const H1_BOTTOM = row([{ name: "창고", color: 0x2c2820 }, { name: "102호" }, { name: "1층 현관", open: true, color: LOUNGE }, { name: "식당", span: 2, color: 0x2b242c }], BOTTOM_ROW_Y, ROW_H, GUEST);
const H1_HALL = H1_BOTTOM[2]!;

/** 해변: 위쪽 숲·앞마당, 가운데 모래사장, 오른쪽 선착장, 아래·오른쪽 아래는 바다 */
const SEA: Wall[] = [
  { x: 24, y: 1220, w: 2352, h: 256 },
  { x: 1760, y: 840, w: 616, h: 380 },
];

export const HYANGSU_ZONES: Partial<Record<FloorId, Zone>> = {
  H_F1: pensionFloor(
    "H_F1",
    "1층 로비",
    row([{ name: "101호" }, { name: "관리실", color: 0x27233a }, { name: "1층 화장실", color: WC }, { name: "103호" }, { name: "104호" }], TOP_ROW_Y, ROW_H, GUEST),
    H1_BOTTOM,
    [{ id: "h1-gate", floor: "H_F1", kind: "gate", x: H1_HALL.x + H1_HALL.w / 2, y: 1420, label: "펜션 현관", toFloor: "H_OUT", toX: 1760, toY: 200 }],
  ),
  H_F2: pensionFloor(
    "H_F2",
    "2층 로비",
    row([{ name: "201호" }, { name: "203호" }, { name: "2층 화장실", color: WC }, { name: "205호" }, { name: "207호" }], TOP_ROW_Y, ROW_H, GUEST),
    row([{ name: "202호" }, { name: "204호" }, { name: "2층 로비 휴게실", open: true, color: LOUNGE }, { name: "206호" }, { name: "208호" }], BOTTOM_ROW_Y, ROW_H, GUEST),
  ),
  H_F3: pensionFloor(
    "H_F3",
    "3층 로비",
    row([{ name: "301호" }, { name: "303호" }, { name: "세탁실", color: 0x192d3b }, { name: "305호" }, { name: "307호" }], TOP_ROW_Y, ROW_H, GUEST),
    row([{ name: "302호" }, { name: "304호" }, { name: "3층 로비 휴게실", open: true, color: LOUNGE }, { name: "306호" }, { name: "308호" }], BOTTOM_ROW_Y, ROW_H, GUEST),
  ),
  H_OUT: {
    id: "H_OUT",
    bg: 0x14261c,
    corridor: "해변",
    muddy: true,
    rooms: [
      room("숲", 40, 40, 1060, 620, 0x1d3320),
      room("펜션 앞마당", 1140, 40, 1220, 560, 0x2a2a26),
      room("모래사장", 40, 700, 1700, 500, 0x6b5b3a),
      room("선착장", 1780, 600, 580, 220, 0x3b2f22),
    ],
    walls: borderWalls(),
    water: SEA,
    portals: [
      { id: "h-out-front", floor: "H_OUT", kind: "gate", x: 1760, y: 110, label: "펜션 현관", toFloor: "H_F1", toX: H1_HALL.x + H1_HALL.w / 2, toY: 1360 },
      { id: "h-out-ship", floor: "H_OUT", kind: "gate", x: 2300, y: 710, label: "여객선 트랩", toFloor: "H_SHIP", toX: 220, toY: 750 },
    ],
    floorTexture: "floor_grass",
  },
  H_SHIP: buildIndoor({
    id: "H_SHIP",
    bg: 0x111a26,
    corridor: "선실 복도",
    top: row([{ name: "1등 객실" }, { name: "2등 객실 A" }, { name: "2등 객실 B" }], TOP_ROW_Y, ROW_H, GUEST),
    bottom: row([{ name: "화물칸", color: 0x2c2820, dusty: true }, { name: "선상 라운지", color: 0x2b2520 }, { name: "연회장", color: 0x26223a }], BOTTOM_ROW_Y, ROW_H, GUEST),
    stairs: false,
    floorTexture: "floor_deck",
    extraPortals: [{ id: "h-ship-gate", floor: "H_SHIP", kind: "gate", x: 110, y: 750, label: "트랩 (해변)", toFloor: "H_OUT", toX: 2200, toY: 710 }],
  }),
};

export const HYANGSU_LABELS: Partial<Record<FloorId, string>> = {
  H_F1: "펜션 1층",
  H_F2: "펜션 2층",
  H_F3: "펜션 3층",
  H_OUT: "해변",
  H_SHIP: "여객선",
};

const Z = (floor: FloorId) => HYANGSU_ZONES[floor]!;
const IN = (floor: FloorId, name: string, places: Place[], mirror = false) => inRoom(Z(floor), name, places, { mirror });
const R = (floor: FloorId, name: string): Room => Z(floor).rooms.find((item) => item.name === name)!;
const GUEST_ROOMS: Array<[FloorId, string, boolean]> = [
  ["H_F1", "101호", false], ["H_F1", "103호", true], ["H_F1", "104호", false], ["H_F1", "102호", true],
  ["H_F2", "201호", false], ["H_F2", "203호", true], ["H_F2", "207호", true], ["H_F2", "202호", false], ["H_F2", "204호", true], ["H_F2", "206호", false], ["H_F2", "208호", true],
  ["H_F3", "301호", false], ["H_F3", "303호", true], ["H_F3", "305호", false], ["H_F3", "307호", true], ["H_F3", "302호", false], ["H_F3", "304호", true], ["H_F3", "306호", false], ["H_F3", "308호", true],
];

export const HYANGSU_FURNITURE: FurnitureDef[] = [
  ...GUEST_ROOMS.flatMap(([floor, name, mirror]) => IN(floor, name, smallGuestRoom(), mirror)),
  ...IN("H_F2", "205호", smallGuestRoom([P("desk", -26, 200, 90, { id: "furn-h-205-desk", label: "205호 책상" })], ["desk"])),
  // ───── 1층 ─────
  ...IN("H_F1", "관리실", [
    P("fuse_box", 110, 12, 0, { id: "furn-h-fuse" }), P("breaker_box", 190, 12, 0, { id: "furn-h-breaker" }),
    P("cctv", 284, 24, 0, { id: "furn-h-cctv", label: "관리실 CCTV 모니터" }),
    P("cabinet", -50, 18, 0, { id: "furn-h-admin-cabinet", label: "관리실 서류함" }),
    P("desk", -26, 210, 90), P("chair", -66, 210), P("sofa", 26, 250, 270), P("plant", 24, -24),
  ]),
  ...IN("H_F1", "1층 화장실", restroom([P("basin", -20, 70, 90, { id: "furn-h-wc1-basin", label: "1층 화장실 세면대" })])),
  ...IN("H_F1", "창고", [
    P("shelf", 80, 18), P("shelf", 220, 18),
    P("toolbox", -50, 22, 0, { id: "furn-h-toolbox", label: "창고 공구상자" }),
    P("crate", 40, 200), P("crate", 88, 200), P("crate", 40, 248),
  ]),
  ...IN("H_F1", "식당", [
    P("counter", 100, 22), P("stove", 210, 22), P("fridge", 270, 22), P("shelf", 400, 18),
    P("table", 120, 200, 0, { id: "furn-h-dining", label: "식당 식탁" }), P("table", 260, 200), P("table", -120, 200), P("table", -260, 200),
    P("table", 120, 320), P("table", -260, 320),
    P("plant", -24, -24),
  ]),
  // ───── 2층 ─────
  ...IN("H_F2", "2층 화장실", restroom()),
  // ───── 3층 ─────
  ...IN("H_F3", "세탁실", [
    P("dryer", 60, 30), P("dryer", 124, 30), P("washer", 215, 30, 0, { id: "furn-h-washer" }), P("dryer", -124, 30), P("dryer", -60, 30),
    P("table", 120, 220, 0, { label: "빨래 개는 탁자", lines: ["개다 만 셔츠가 놓여 있다.", "세제 냄새가 진하다."] }),
    P("basin", -20, 220, 90),
  ]),
  // ───── 로비 휴게 공간 (벽 없음) ─────
  ...(() => {
    const lounge2 = R("H_F2", "2층 로비 휴게실");
    const lounge3 = R("H_F3", "3층 로비 휴게실");
    const hall = H1_HALL;
    const cx2 = lounge2.x + lounge2.w / 2;
    const cx3 = lounge3.x + lounge3.w / 2;
    const cxh = hall.x + hall.w / 2;
    return [
      ...at("H_F2", [
        P("wardrobe", cx2 - 120, 1452, 180, { id: "furn-h-lobby-wardrobe", label: "2층 로비 옷장" }),
        P("sofa", cx2 + 90, 1448, 180), P("table", cx2 + 90, 1380), P("plant", lounge2.x + 40, 1452),
      ]),
      ...at("H_F3", [P("sofa", cx3, 1448, 180), P("table", cx3, 1380), P("plant", lounge3.x + 40, 1452), P("plant", lounge3.x + lounge3.w - 40, 1452)]),
      ...at("H_F1", [P("plant", cxh - 160, 1452), P("plant", cxh + 160, 1452), P("bench", cxh, 1100, 0, { label: "현관 벤치" })]),
    ];
  })(),
  // 로비 복도: 화분 (벽에 붙임)
  ...(["H_F1", "H_F2", "H_F3"] as FloorId[]).flatMap((floor) => at(floor, [P("plant", 44, 524), P("plant", 2356, 524), P("water_cooler", 960, 520)])),
  // ───── 해변 ─────
  ...at("H_OUT", [
    P("tree", 300, 300, 0, { id: "furn-h-tree", label: "숲속 나무" }),
    P("tree", 120, 120), P("tree", 520, 160), P("tree", 760, 420), P("tree", 980, 160), P("tree", 160, 520), P("tree", 600, 560),
    P("parasol", 700, 900, 0, { id: "furn-h-parasol", label: "모래사장 파라솔" }), P("parasol", 1200, 1000), P("parasol", 300, 1050),
    P("bench", 1500, 300), P("bench", 1500, 480), P("plant", 1600, 70), P("plant", 1920, 70),
    P("lifebuoy", 1900, 620), P("lifebuoy", 2100, 620),
  ]),
  // ───── 여객선 ─────
  ...IN("H_SHIP", "1등 객실", guestRoom()),
  ...IN("H_SHIP", "2등 객실 A", guestRoom([], ["sofa", "table"]), true),
  ...IN("H_SHIP", "2등 객실 B", guestRoom([], ["sofa", "table"])),
  ...IN("H_SHIP", "화물칸", [
    P("shelf", 90, 18), P("shelf", 230, 18), P("shelf", 370, 18),
    P("powder_keg", -50, 40, 0, { id: "furn-h-powder", label: "화물칸 화약 상자" }),
    P("crate", 40, 200), P("crate", 88, 200), P("crate", 40, 248), P("crate", -40, 220), P("crate", -88, 220),
  ]),
  ...IN("H_SHIP", "선상 라운지", [
    P("counter", 200, 22, 0, { label: "선상 바" }), P("coffee_machine", 310, 18),
    P("sofa", 26, 220, 270), P("table", 110, 220), P("round_table", 400, 220), P("round_table", 560, 220), P("plant", -24, -24),
  ]),
  ...IN("H_SHIP", "연회장", [
    P("stage", 360, 50),
    P("round_table", 120, 200), P("round_table", 260, 200), P("round_table", 460, 200), P("round_table", 600, 200),
  ]),
];

const dining = R("H_F1", "식당");

export const HYANGSU_LANDMARKS: Array<Omit<Landmark, "x" | "y" | "floor"> & Partial<Pick<Landmark, "x" | "y" | "floor">>> = [
  { id: "h-deduction", floor: "H_F1", kind: "deduction", x: dining.x + dining.w * 0.72, y: dining.y + 200, label: "추리대 (식당)" },
  { id: "h-laundry", kind: "laundry", furniture: "furn-h-washer", label: "세탁기" },
  { id: "h-fuse", kind: "fuse", furniture: "furn-h-fuse", label: "퓨즈" },
  { id: "h-breaker", kind: "breaker", furniture: "furn-h-breaker", label: "차단기" },
  { id: "h-sink", kind: "sink", furniture: "furn-h-wc1-basin", label: "1층 화장실 세면대" },
  { id: "h-cctv", kind: "cctv", furniture: "furn-h-cctv", label: "관리실 CCTV" },
];

export const HYANGSU_FARM: Array<{ id: string; furniture: string; label: string; pool: ItemId[]; killerOnly?: boolean }> = [
  { id: "h-tool", furniture: "furn-h-toolbox", label: "창고 공구상자", pool: ["pipe", "rope", "dagger", "baseball_bat", "ice", "silencer"], killerOnly: true },
  { id: "h-desk", furniture: "furn-h-205-desk", label: "205호 책상", pool: ["camera", "magnifier", "evidence_bag", "pistol"] },
  { id: "h-wardrobe", furniture: "furn-h-lobby-wardrobe", label: "2층 로비 옷장", pool: ["necktie", "raincoat"] },
  { id: "h-powder", furniture: "furn-h-powder", label: "화물칸 화약 상자", pool: ["time_bomb", "remote_bomb"] },
  { id: "h-dining", furniture: "furn-h-dining", label: "식당 식탁", pool: ["knife", "ice"] },
  { id: "h-tree", furniture: "furn-h-tree", label: "숲속 나무", pool: ["baseball_bat", "crossbow"] },
  { id: "h-sand", furniture: "furn-h-parasol", label: "모래사장 파라솔", pool: ["rope", "frisk"] },
  { id: "h-admin", furniture: "furn-h-admin-cabinet", label: "관리실 서류함", pool: ["luminol", "poison_test", "corpse_state", "frisk"] },
  // 파밍 지점 추가 (2026-12-28): 펜션 방·창고·식당·세탁실·여객선·선착장
  { id: "h-101-desk", furniture: "H_F1:desk:448:244:4", label: "101호 책상", pool: ["magnifier", "frisk", "pistol"] },
  { id: "h-store-shelf", furniture: "H_F1:shelf:124:1438:0", label: "창고 선반", pool: ["pipe", "flashlight"] },
  { id: "h-fridge", furniture: "H_F1:fridge:1724:1434:2", label: "식당 냉장고", pool: ["cyanide", "knife", "coagulant"] },
  { id: "h-207-wardrobe", furniture: "H_F2:wardrobe:1984:66:3", label: "207호 옷장", pool: ["necktie", "rope", "surveillance"] },
  { id: "h-202-wardrobe", furniture: "H_F2:wardrobe:414:1434:3", label: "202호 옷장", pool: ["necktie", "e_bracelet"] },
  { id: "h-laundry-table", furniture: "H_F3:table:1104:264:5", label: "세탁실 빨래 개는 탁자", pool: ["rope", "flashlight"] },
  { id: "h-301-desk", furniture: "H_F3:desk:448:244:4", label: "301호 책상", pool: ["strychnine", "magnifier"] },
  { id: "h-ship-wardrobe", furniture: "H_SHIP:wardrobe:728:66:3", label: "1등 객실 옷장", pool: ["dagger", "camera"] },
  { id: "h-ship-bar", furniture: "H_SHIP:counter:1028:1434:0", label: "선상 바", pool: ["cyanide", "knife", "tape"] },
  { id: "h-lifebuoy", furniture: "H_OUT:lifebuoy:1900:620:14", label: "선착장 구명환 보관대", pool: ["rope", "frisk"] },
];

export const HYANGSU_BINS = [
  { id: "bin-h1", floor: "H_F1" as FloorId, x: 1300, y: 524, label: "1층 쓰레기통" },
  { id: "bin-h2", floor: "H_F2" as FloorId, x: 1300, y: 524, label: "2층 쓰레기통" },
  { id: "bin-h3", floor: "H_F3" as FloorId, x: 1300, y: 524, label: "3층 쓰레기통" },
  { id: "bin-h-out", floor: "H_OUT" as FloorId, x: 1400, y: 70, label: "해변 쓰레기통" },
  { id: "bin-h-ship", floor: "H_SHIP" as FloorId, x: 1300, y: 524, label: "여객선 쓰레기통" },
];

const mid = (floor: FloorId, name: string, dx = 0, dy = 0): SpawnPoint => {
  const r = R(floor, name);
  return { floor, x: Math.round(r.x + r.w / 2 + dx), y: Math.round(r.y + r.h / 2 + dy) };
};

export const HYANGSU_NPCS: NpcDef[] = [
  { id: "h-n1", gender: "MALE", name: "302호 투숙객", patrol: false, ...mid("H_F3", "302호", 0, -150) },
  { id: "h-n2", gender: "FEMALE", name: "307호 투숙객", patrol: false, ...mid("H_F3", "307호", 4, -38) },
  { id: "h-n3", gender: "FEMALE", name: "3층 청소 직원", patrol: false, ...mid("H_F3", "3층 로비 휴게실", 0, -120) },
  { id: "h-n4", gender: "MALE", name: "204호 투숙객", patrol: false, ...mid("H_F2", "204호", -1, 34) },
  { id: "h-n5", gender: "FEMALE", name: "2층 로비 손님", patrol: false, ...mid("H_F2", "2층 로비 휴게실", 0, -120) },
  { id: "h-n6", gender: "MALE", name: "206호 투숙객", patrol: false, ...mid("H_F2", "206호", 3, 34) },
  { id: "h-n7", gender: "FEMALE", name: "101호 투숙객", patrol: false, ...mid("H_F1", "101호", -3, -38) },
  { id: "h-n8", gender: "MALE", name: "104호 투숙객", patrol: false, ...mid("H_F1", "104호", 4, -38) },
  { id: "h-n9", gender: "MALE", name: "화장실 청소부", patrol: false, ...mid("H_F1", "1층 화장실", 1, -38) },
  { id: "h-n10", gender: "MALE", name: "해변 낚시꾼", patrol: false, floor: "H_OUT", x: 2000, y: 720 },
  { id: "h-n11", gender: "MALE", name: "여객선 선원", patrol: false, ...mid("H_SHIP", "연회장", 0, 34) },
  {
    id: "h-n12",
    gender: "FEMALE",
    name: "펜션 매니저",
    patrol: true,
    floor: "H_F1",
    x: 160,
    y: 750,
    route: [
      { floor: "H_F1", x: 160, y: 750 },
      { floor: "H_F1", x: 2200, y: 750 },
      { floor: "H_F2", x: 2200, y: 750 },
      { floor: "H_F2", x: 160, y: 750 },
    ],
  },
];

export const HYANGSU_SPAWNS: SpawnPoint[] = [
  mid("H_F1", "103호", 0, 150), mid("H_F1", "102호", 0, -150), mid("H_F1", "식당", 0, 0),
  mid("H_F2", "201호", 0, 150), mid("H_F2", "203호", 0, 150), mid("H_F2", "207호", 0, 150), mid("H_F2", "208호", 0, -150),
  mid("H_F3", "301호", 0, 150), mid("H_F3", "305호", 0, 150), mid("H_F3", "306호", 0, -150), mid("H_F3", "308호", 0, -150),
  { floor: "H_OUT", x: 1500, y: 200 }, { floor: "H_OUT", x: 900, y: 800 }, { floor: "H_OUT", x: 400, y: 420 },
  mid("H_SHIP", "선상 라운지", 0, 60), mid("H_SHIP", "1등 객실", 0, 150),
];

export function hyangsuLobbySpot(index: number): SpawnPoint {
  return { floor: "H_F1", x: 860 + (index % 6) * 80, y: 760 + Math.floor(index / 6) * 60 };
}
