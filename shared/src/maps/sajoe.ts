import type { ItemId } from "../items";
import type { FloorId } from "../types";
import { at, classroom, inRoom, P, restroom, type FurnitureDef, type Place } from "../furnitureKit";
import {
  BOTTOM_ROW_Y,
  ROW_H,
  TOP_ROW_Y,
  borderWalls,
  buildIndoor,
  openingWalls,
  room,
  row,
  type Landmark,
  type NpcDef,
  type Room,
  type SpawnPoint,
  type Zone,
} from "../zonekit";

/**
 * 사죄 계승 맵: 4층 학교 + 운동장(식당·도서실·강당·체육창고).
 * 방 배치·파밍 지점·시설 위치는 원작 「추리게임: 사죄 0.5」의 구조를 따르고, NPC 이름과 대사는 새로 썼다.
 * 층마다 위쪽 5칸 · 복도 · 아래쪽 5칸, 양 끝에 비상계단, 엘리베이터 없음.
 */

const CLASS = 0x24293d;
const WC = 0x1a2d3b;

function schoolFloor(id: FloorId, corridor: string, top: Room[], bottom: Room[], extra: Partial<Zone> = {}): Zone {
  return { ...buildIndoor({ id, bg: 0x141a26, corridor, top, bottom, floorTexture: "floor_linoleum", extraPortals: extra.portals }) };
}

const S1_TOP = row([{ name: "양호실" }, { name: "교장실" }, { name: "1층 화장실", color: WC }, { name: "생활지도부실" }, { name: "학생휴게실" }], TOP_ROW_Y, ROW_H, CLASS);
const S1_BOTTOM = row([{ name: "컴퓨터실" }, { name: "행정실" }, { name: "1층 홀", open: true, color: 0x1d2433 }, { name: "교무실", span: 2 }], BOTTOM_ROW_Y, ROW_H, CLASS);
const HALL = S1_BOTTOM[2]!;

const S_OUT_ROOMS: Room[] = [
  room("운동장", 40, 40, 1400, 1420, 0x2a3a24),
  room("체육창고", 80, 1110, 330, 340, 0x2c2820, { door: "top" }),
  room("식당", 1480, 40, 880, 660, 0x2b242c, { door: "bottom" }),
  room("도서실", 1480, 800, 430, 660, 0x2b2538, { door: "top" }),
  room("강당", 1930, 800, 430, 660, 0x26223a, { door: "top" }),
];

export const SAJOE_ZONES: Partial<Record<FloorId, Zone>> = {
  S_F1: schoolFloor("S_F1", "1층 복도", S1_TOP, S1_BOTTOM, {
    portals: [{ id: "s1-gate", floor: "S_F1", kind: "gate", x: HALL.x + HALL.w / 2, y: 1420, label: "운동장 쪽 현관", toFloor: "S_OUT", toX: 700, toY: 170 }],
  }),
  S_F2: schoolFloor(
    "S_F2",
    "2층 복도",
    row([{ name: "1-1" }, { name: "1-2" }, { name: "2층 화장실", color: WC }, { name: "1-4" }, { name: "매점", color: 0x2b2520 }], TOP_ROW_Y, ROW_H, CLASS),
    row([{ name: "가사실", color: 0x192d3b }, { name: "설비실", color: 0x2c2820 }, { name: "1-3" }, { name: "1-5" }, { name: "1-6" }], BOTTOM_ROW_Y, ROW_H, CLASS),
  ),
  S_F3: schoolFloor(
    "S_F3",
    "3층 복도",
    row([{ name: "2-1" }, { name: "성적처리실", color: 0x27233a }, { name: "3층 화장실", color: WC }, { name: "생물실", color: 0x163333 }, { name: "물상실", color: 0x163333 }], TOP_ROW_Y, ROW_H, CLASS),
    row([{ name: "2-2" }, { name: "2-3" }, { name: "2-4" }, { name: "2-5" }, { name: "2-6" }], BOTTOM_ROW_Y, ROW_H, CLASS),
  ),
  S_F4: schoolFloor(
    "S_F4",
    "4층 복도",
    row([{ name: "3-1" }, { name: "3-3" }, { name: "4층 화장실", color: WC }, { name: "3-4" }, { name: "3-5" }], TOP_ROW_Y, ROW_H, CLASS),
    row([{ name: "3-2" }, { name: "음악실", color: 0x26223a }, { name: "4층 휴게 공간", open: true, color: 0x1d2433 }, { name: "동아리방", color: 0x2b2538 }, { name: "3-6" }], BOTTOM_ROW_Y, ROW_H, CLASS),
  ),
  S_OUT: {
    id: "S_OUT",
    bg: 0x16241a,
    corridor: "학교 마당",
    muddy: true,
    rooms: S_OUT_ROOMS,
    walls: [
      ...borderWalls(),
      ...openingWalls(80, 1110, 330, 340, "top"),
      ...openingWalls(1480, 40, 880, 660, "bottom"),
      ...openingWalls(1480, 800, 430, 660, "top"),
      ...openingWalls(1930, 800, 430, 660, "top"),
    ],
    portals: [{ id: "s-out-gate", floor: "S_OUT", kind: "gate", x: 700, y: 90, label: "본관 현관", toFloor: "S_F1", toX: HALL.x + HALL.w / 2, toY: 1360 }],
    floorTexture: "floor_grass",
  },
};

export const SAJOE_LABELS: Partial<Record<FloorId, string>> = {
  S_F1: "1층",
  S_F2: "2층",
  S_F3: "3층",
  S_F4: "4층",
  S_OUT: "운동장",
};

const Z = (floor: FloorId) => SAJOE_ZONES[floor]!;
const IN = (floor: FloorId, name: string, places: Place[], mirror = false) => inRoom(Z(floor), name, places, { mirror });
const R = (floor: FloorId, name: string): Room => Z(floor).rooms.find((item) => item.name === name)!;

export const SAJOE_FURNITURE: FurnitureDef[] = [
  // ───── 1층 ─────
  ...IN("S_F1", "양호실", [
    P("hospital_bed", 50, 70), P("hospital_bed", 130, 70),
    P("med_cabinet", 300, 17),
    P("desk", -26, 200, 90, { id: "furn-s-nurse-desk", label: "양호실 책상" }), P("chair", -66, 200),
    P("water_cooler", 24, -24),
  ]),
  ...IN("S_F1", "교장실", [
    P("bookshelf", 80, 18), P("desk", 215, 70, 0, { label: "교장 책상" }), P("chair", 215, 30),
    P("wardrobe", -60, 22, 0, { id: "furn-s-principal-wardrobe", label: "교장실 옷장" }),
    P("sofa", 26, 250, 270), P("table", 100, 250), P("plant", -20, -20),
  ]),
  ...IN("S_F1", "1층 화장실", restroom([P("basin", -20, 70, 90, { id: "furn-s-wc1-basin", label: "1층 화장실 세면대" })])),
  ...IN("S_F1", "생활지도부실", [
    P("desk", 110, 60), P("chair", 110, 100), P("desk", 290, 60), P("chair", 290, 100),
    P("cabinet", -50, 18), P("sofa", 26, 270, 270), P("table", 100, 270),
  ], true),
  ...IN("S_F1", "학생휴게실", [
    P("sofa", 215, 26), P("sofa", 26, 200, 270), P("table", 120, 200),
    P("vending", -32, 22), P("water_cooler", -22, 200), P("plant", 24, -24),
  ]),
  ...IN("S_F1", "컴퓨터실", [
    P("computer_desk", 70, 40), P("computer_desk", 190, 40), P("computer_desk", 310, 40),
    P("computer_desk", 70, 130), P("computer_desk", 190, 130), P("computer_desk", 310, 130),
    P("computer_desk", 70, 220), P("computer_desk", 310, 220),
  ]),
  ...IN("S_F1", "행정실", [
    P("cabinet", 50, 18), P("cabinet", 120, 18), P("reception", 230, 70, 0, { label: "행정실 창구" }),
    P("cctv", 360, 24, 0, { id: "furn-s-cctv", label: "행정실 CCTV 모니터" }),
    P("desk", -26, 230, 90), P("water_cooler", 24, -24),
  ]),
  ...IN("S_F1", "교무실", [
    P("desk", 100, 60), P("desk", 220, 60), P("desk", 340, 60),
    P("desk", 100, 160), P("desk", 220, 160), P("desk", 340, 160),
    P("bookshelf", 560, 18), P("bookshelf", 690, 18), P("cabinet", 810, 18),
    P("sofa", -26, 250, 90), P("water_cooler", -24, -24),
  ]),
  // ───── 2층 ─────
  ...IN("S_F2", "1-1", classroom()),
  ...IN("S_F2", "1-2", classroom()),
  ...IN("S_F2", "2층 화장실", restroom()),
  ...IN("S_F2", "1-4", classroom()),
  ...IN("S_F2", "매점", [
    P("counter", 120, 22, 0, { label: "매점 계산대" }), P("shelf", 280, 18), P("vending", -30, 22),
    P("round_table", 130, 220), P("round_table", 290, 220),
  ]),
  ...IN("S_F2", "가사실", [
    P("counter", 100, 22, 0, { label: "조리대" }), P("stove", 210, 22), P("fridge", 270, 22),
    P("washer", -50, 30, 0, { id: "furn-s-home-washer" }),
    P("table", 120, 200, 0, { label: "조리 실습대" }), P("table", 290, 200, 0, { label: "조리 실습대" }),
  ]),
  ...IN("S_F2", "설비실", [
    P("fuse_box", 110, 12, 0, { id: "furn-s-fuse" }), P("breaker_box", 190, 12, 0, { id: "furn-s-breaker" }),
    P("panel", 290, 14), P("toolbox", -50, 22, 0, { id: "furn-s-toolbox", label: "설비실 공구함" }),
    P("shelf", 20, 220, 270), P("crate", 130, 230), P("crate", 178, 230),
  ]),
  ...IN("S_F2", "1-3", classroom()),
  ...IN("S_F2", "1-5", classroom()),
  ...IN("S_F2", "1-6", classroom()),
  // ───── 3층 ─────
  ...IN("S_F3", "2-1", classroom()),
  ...IN("S_F3", "성적처리실", [
    P("computer_desk", 110, 40), P("computer_desk", 300, 40), P("desk", 110, 150), P("desk", 300, 150),
    P("cabinet", 26, 260, 270), P("cabinet", -26, 260, 90),
  ]),
  ...IN("S_F3", "3층 화장실", restroom()),
  ...IN("S_F3", "생물실", [
    P("med_cabinet", 215, 15, 0, { id: "furn-s-bio-cabinet", label: "생물실 약품 보관함" }),
    P("lab_table", 115, 105), P("lab_table", 315, 105), P("lab_table", 115, 215), P("lab_table", 315, 215),
  ]),
  ...IN("S_F3", "물상실", [
    P("shelf", 215, 18), P("lab_table", 115, 105), P("lab_table", 315, 105), P("lab_table", 115, 215), P("lab_table", 315, 215),
  ]),
  ...IN("S_F3", "2-2", classroom()),
  ...IN("S_F3", "2-3", classroom()),
  ...IN("S_F3", "2-4", classroom()),
  ...IN("S_F3", "2-5", classroom()),
  ...IN("S_F3", "2-6", classroom()),
  // ───── 4층 ─────
  ...IN("S_F4", "3-1", classroom()),
  ...IN("S_F4", "3-3", classroom()),
  ...IN("S_F4", "4층 화장실", restroom()),
  ...IN("S_F4", "3-4", classroom()),
  ...IN("S_F4", "3-5", classroom()),
  ...IN("S_F4", "3-2", classroom()),
  ...IN("S_F4", "음악실", [
    P("piano", 80, 36), P("blackboard", 260, 7),
    P("school_desk", 150, 150), P("school_desk", 240, 150), P("school_desk", 330, 150),
    P("school_desk", 150, 230), P("school_desk", 240, 230), P("school_desk", 330, 230),
  ]),
  ...IN("S_F4", "동아리방", [
    P("shelf", 215, 18), P("crate", -40, 30, 0, { id: "furn-s-club-box", label: "동아리방 상자" }),
    P("sofa", 26, 200, 270), P("table", 110, 200), P("plant", -20, -20),
  ]),
  ...IN("S_F4", "3-6", classroom()),
  // ───── 운동장 ─────
  ...inRoom(Z("S_OUT"), "체육창고", [
    P("shelf", 90, 18), P("shelf", 230, 18),
    P("crate", 40, 180, 0, { id: "furn-s-gym-crate", label: "체육창고 상자" }), P("crate", -40, 180),
  ]),
  ...inRoom(Z("S_OUT"), "식당", [
    P("counter", 90, 22), P("stove", 200, 22), P("fridge", 260, 22),
    P("shelf", -70, 18, 0, { id: "furn-s-cafeteria-shelf", label: "식당 배식대 선반" }),
    P("table", 120, 220), P("table", 300, 220), P("table", 540, 220), P("table", 720, 220),
    P("table", 120, 340), P("table", 720, 340),
  ]),
  ...inRoom(Z("S_OUT"), "도서실", [
    P("bookshelf", 80, 18), P("bookshelf", 210, 18), P("bookshelf", 330, 18),
    P("bookshelf", 90, 120), P("bookshelf", 300, 120),
    P("table", 120, 250, 0, { label: "열람 탁자" }), P("table", 300, 250, 0, { label: "열람 탁자" }),
  ]),
  ...inRoom(Z("S_OUT"), "강당", [
    P("stage", 195, 50),
    P("school_desk", 90, 200), P("school_desk", 160, 200), P("school_desk", 230, 200), P("school_desk", 300, 200),
    P("school_desk", 90, 270), P("school_desk", 300, 270),
  ]),
  ...at("S_OUT", [
    P("tree", 700, 1390, 0, { id: "furn-s-tree", label: "운동장 나무" }),
    P("tree", 120, 120), P("tree", 1340, 120), P("tree", 520, 1390), P("tree", 1000, 1390), P("tree", 1340, 1000),
    P("bench", 400, 70), P("bench", 1000, 70), P("water_cooler", 1400, 680),
  ]),
  // 복도: 정수기·화분 (벽에 붙임)
  ...(["S_F1", "S_F2", "S_F3", "S_F4"] as FloorId[]).flatMap((floor) => at(floor, [
    P("water_cooler", 960, 520), P("plant", 44, 524), P("plant", 2356, 524),
  ])),
  ...at("S_F4", [P("bench", 1200, 1200, 0, { label: "휴게 공간 벤치" }), P("vending", 1010, 1440, 180)]),
  ...at("S_F1", [P("plant", 1010, 1452), P("plant", 1390, 1452)]),
];

const deskRoom = R("S_F1", "교무실");

export const SAJOE_LANDMARKS: Array<Omit<Landmark, "x" | "y" | "floor"> & Partial<Pick<Landmark, "x" | "y" | "floor">>> = [
  { id: "s-deduction", floor: "S_F1", kind: "deduction", x: deskRoom.x + deskRoom.w * 0.68, y: deskRoom.y + 300, label: "추리대 (교무실)" },
  { id: "s-laundry", kind: "laundry", furniture: "furn-s-home-washer", label: "가사실 세탁기" },
  { id: "s-fuse", kind: "fuse", furniture: "furn-s-fuse", label: "퓨즈" },
  { id: "s-breaker", kind: "breaker", furniture: "furn-s-breaker", label: "차단기" },
  { id: "s-sink", kind: "sink", furniture: "furn-s-wc1-basin", label: "1층 화장실 세면대" },
  { id: "s-cctv", kind: "cctv", furniture: "furn-s-cctv", label: "행정실 CCTV" },
];

export const SAJOE_FARM: Array<{ id: string; furniture: string; label: string; pool: ItemId[]; killerOnly?: boolean }> = [
  { id: "s-gym", furniture: "furn-s-gym-crate", label: "체육창고 상자", pool: ["rope", "baseball_bat", "ice", "raincoat"], killerOnly: true },
  { id: "s-tree", furniture: "furn-s-tree", label: "운동장 나무", pool: ["crossbow", "camera"] },
  { id: "s-principal", furniture: "furn-s-principal-wardrobe", label: "교장실 옷장", pool: ["raincoat", "necktie", "evidence_bag"] },
  { id: "s-bio", furniture: "furn-s-bio-cabinet", label: "생물실 약품 보관함", pool: ["luminol", "ttx", "dry_ice", "strychnine"] },
  { id: "s-tool", furniture: "furn-s-toolbox", label: "설비실 공구함", pool: ["pipe", "baseball_bat", "time_bomb"] },
  { id: "s-cafeteria", furniture: "furn-s-cafeteria-shelf", label: "식당 배식대 선반", pool: ["knife", "ice"] },
  { id: "s-club", furniture: "furn-s-club-box", label: "동아리방 상자", pool: ["magnifier", "frisk", "flashlight", "tape"] },
  { id: "s-nurse", furniture: "furn-s-nurse-desk", label: "양호실 책상", pool: ["corpse_state", "poison_test", "frisk", "coagulant", "camera"] },
  // 파밍 지점 추가 (2026-12-28): 각 층 교무·행정 시설, 매점, 가사실, 물상실, 음악실, 도서실
  { id: "s-med-cabinet", furniture: "S_F1:med_cabinet:344:61:2", label: "양호실 약장", pool: ["cyanide", "strychnine", "poison_test"] },
  { id: "s-principal-desk", furniture: "S_F1:desk:729:114:1", label: "교장 책상", pool: ["pistol", "magnifier", "e_bracelet"] },
  { id: "s-guidance", furniture: "S_F1:cabinet:1504:62:4", label: "생활지도부실 보관함", pool: ["frisk", "surveillance", "dagger"] },
  { id: "s-admin", furniture: "S_F1:cabinet:564:1438:0", label: "행정실 보관함", pool: ["camera", "tape"] },
  { id: "s-staff-shelf", furniture: "S_F1:bookshelf:2014:1438:6", label: "교무실 책장", pool: ["magnifier", "corpse_state"] },
  { id: "s-store", furniture: "S_F2:shelf:2204:62:1", label: "매점 선반", pool: ["knife", "flashlight"] },
  { id: "s-home-fridge", furniture: "S_F2:fridge:314:1434:2", label: "가사실 냉장고", pool: ["knife", "dry_ice"] },
  { id: "s-physics", furniture: "S_F3:shelf:2139:62:0", label: "물상실 선반", pool: ["time_bomb", "dry_ice", "coagulant"] },
  { id: "s-music", furniture: "S_F4:piano:594:1420:0", label: "음악실 피아노", pool: ["necktie", "tape"] },
  { id: "s-library", furniture: "S_OUT:bookshelf:1580:1422:0", label: "도서실 책장", pool: ["magnifier", "e_bracelet", "rope"] },
];

export const SAJOE_BINS = [
  { id: "bin-s1", floor: "S_F1" as FloorId, x: 1300, y: 524, label: "1층 쓰레기통" },
  { id: "bin-s2", floor: "S_F2" as FloorId, x: 1300, y: 524, label: "2층 쓰레기통" },
  { id: "bin-s3", floor: "S_F3" as FloorId, x: 1300, y: 524, label: "3층 쓰레기통" },
  { id: "bin-s4", floor: "S_F4" as FloorId, x: 1300, y: 524, label: "4층 쓰레기통" },
  { id: "bin-s-out", floor: "S_OUT" as FloorId, x: 1440, y: 760, label: "운동장 쓰레기통" },
];

/** 방 안쪽 한 점 (문 반대쪽 깊숙이 들어가지 않게 가운데쯤) */
const mid = (floor: FloorId, name: string, dx = 0, dy = 0): SpawnPoint => {
  const r = R(floor, name);
  return { floor, x: Math.round(r.x + r.w / 2 + dx), y: Math.round(r.y + r.h / 2 + dy) };
};

export const SAJOE_NPCS: NpcDef[] = [
  { id: "s-n1", gender: "FEMALE", name: "양호 선생님", patrol: false, ...mid("S_F1", "양호실", -3, -38) },
  { id: "s-n2", gender: "MALE", name: "현관 당직 교사", patrol: false, ...mid("S_F1", "1층 홀", 0, -60) },
  { id: "s-n3", gender: "MALE", name: "학생부장", patrol: false, ...mid("S_F1", "생활지도부실", 0, 0) },
  { id: "s-n4", gender: "FEMALE", name: "매점 아주머니", patrol: false, ...mid("S_F2", "매점", 0, -110) },
  { id: "s-n5", gender: "FEMALE", name: "화장실 청소부", patrol: false, ...mid("S_F2", "2층 화장실", 1, -38) },
  { id: "s-n6", gender: "FEMALE", name: "가사 선생님", patrol: false, ...mid("S_F2", "가사실", 0, 30) },
  { id: "s-n7", gender: "MALE", name: "성적 담당 교사", patrol: false, ...mid("S_F3", "성적처리실", -1, -38) },
  { id: "s-n8", gender: "FEMALE", name: "2-2 반장", patrol: false, ...mid("S_F3", "2-2", 0, -150) },
  { id: "s-n9", gender: "MALE", name: "2-5 지각생", patrol: false, ...mid("S_F3", "2-5", 3, 34) },
  { id: "s-n10", gender: "FEMALE", name: "음악 선생님", patrol: false, ...mid("S_F4", "음악실", -120, 60) },
  { id: "s-n11", gender: "FEMALE", name: "3-5 자습생", patrol: false, ...mid("S_F4", "3-5", 4, -38) },
  { id: "s-n12", gender: "MALE", name: "체육 선생님", patrol: false, floor: "S_OUT", x: 700, y: 700 },
  { id: "s-n13", gender: "FEMALE", name: "도서부 학생", patrol: false, ...mid("S_OUT", "도서실", 0, 120) },
  {
    id: "s-n14",
    gender: "MALE",
    name: "3·4층 순찰 경비",
    patrol: true,
    floor: "S_F3",
    x: 160,
    y: 750,
    route: [
      { floor: "S_F3", x: 160, y: 750 },
      { floor: "S_F3", x: 2200, y: 750 },
      { floor: "S_F4", x: 2200, y: 750 },
      { floor: "S_F4", x: 160, y: 750 },
    ],
  },
];

export const SAJOE_SPAWNS: SpawnPoint[] = [
  mid("S_F1", "학생휴게실", 0, 60), mid("S_F1", "컴퓨터실", 0, -130), mid("S_F1", "행정실", 0, -100), mid("S_F1", "교무실", -200, -120),
  mid("S_F2", "1-1", 0, 170), mid("S_F2", "1-4", 0, 170), mid("S_F2", "1-3", 0, -170), mid("S_F2", "1-6", 0, -170),
  mid("S_F3", "2-1", 0, 170), mid("S_F3", "물상실", 0, 170), mid("S_F3", "2-4", 0, -170),
  mid("S_F4", "3-1", 0, 170), mid("S_F4", "3-4", 0, 170), mid("S_F4", "3-6", 0, -170), mid("S_F4", "4층 휴게 공간", 0, 60),
  { floor: "S_OUT", x: 400, y: 400 }, { floor: "S_OUT", x: 1100, y: 900 }, mid("S_OUT", "식당", 0, 120),
];

export function sajoeLobbySpot(index: number): SpawnPoint {
  return { floor: "S_F1", x: 860 + (index % 6) * 80, y: 760 + Math.floor(index / 6) * 60 };
}
