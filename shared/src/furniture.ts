import type { FloorId } from "./types";
import { ZONES, registerSolids, type Landmark } from "./world";
import { HYANGSU_FURNITURE, HYANGSU_LANDMARKS } from "./maps/hyangsu";
import { SAJOE_FURNITURE, SAJOE_LANDMARKS } from "./maps/sajoe";
import { at, furnitureFront, guestRoom, inRoom as inZoneRoom, P, type FurnitureDef, type FurnitureKind, type Place } from "./furnitureKit";

export * from "./furnitureKit";

/** 현재 맵(맨션): 층 이름으로 방을 찾는다. */
const inRoom = (floor: FloorId, name: string, places: Place[], opts: { mirror?: boolean } = {}): FurnitureDef[] =>
  inZoneRoom(ZONES[floor], name, places, opts);

/**
 * 가구: 방 성격에 맞게 벽에 붙여 배치한다.
 * - solid 가구는 이동을 막는다(서버·클라이언트 같은 moveBody 규칙). 시야는 막지 않는다.
 * - E 키로 살펴보면 대사(lines)가 나온다. 파밍 지점(FARM_SPOTS.furniture)이 붙은 가구는 파밍이 우선.
 * 회전(rot)은 그림 기준: 0 이면 등이 위쪽 벽, 90 이면 오른쪽 벽, 180 아래쪽, 270 왼쪽 벽에 붙는다.
 */

const ROOM_FURNITURE: FurnitureDef[] = [
  // ───── 1층 ─────
  ...inRoom("FLOOR_1", "101호", guestRoom([P("dresser", 340, 20, 0, { id: "furn-101-dresser", label: "101호 서랍장" })])),
  ...inRoom("FLOOR_1", "102호", guestRoom(), { mirror: true }),
  ...inRoom("FLOOR_1", "103호", guestRoom([P("wardrobe", -60, 22, 0, { id: "furn-103-wardrobe", label: "103호 옷장" })], ["wardrobe"])),
  ...inRoom("FLOOR_1", "104호", guestRoom(), { mirror: true }),
  ...inRoom("FLOOR_1", "공용 화장실", [
    P("toilet", 50, 24), P("partition", 100, 48),
    P("toilet", 150, 24), P("partition", 200, 48),
    P("toilet", 250, 24), P("partition", 300, 48),
    P("toilet", 350, 24), P("partition", 400, 48),
    P("basin", -20, 70, 90, { id: "furn-wc-basin", label: "화장실 세면대" }), P("basin", -20, 150, 90),
    P("plant", 20, -20),
  ]),
  ...inRoom("FLOOR_1", "관리실", [
    P("cabinet", 60, 20, 0, { id: "furn-admin-cabinet", label: "관리실 보관함" }),
    P("cabinet", 130, 20),
    P("cctv", 280, 24, 0, { id: "furn-admin-cctv", label: "관리실 CCTV 모니터" }),
    P("chair", 280, 62),
    P("breaker_box", 440, 12, 0, { id: "furn-admin-breaker" }),
    P("reception", 300, 210),
    P("sofa", -26, 250, 90),
    P("basin", -20, 70, 90, { id: "furn-admin-basin", label: "관리실 세면대" }),
    P("plant", 20, -20),
  ]),
  // ───── 2층 ─────
  ...inRoom("FLOOR_2", "201호", guestRoom([P("table", 100, 290, 0, { id: "furn-201-table", label: "201호 탁자" })], ["table"])),
  ...inRoom("FLOOR_2", "202호", guestRoom(), { mirror: true }),
  ...inRoom("FLOOR_2", "203호", guestRoom()),
  ...inRoom("FLOOR_2", "204호", guestRoom([P("nightstand", 110, 20, 0, { id: "furn-204-nightstand", label: "204호 침대 옆 협탁" })], ["nightstand"]), { mirror: true }),
  ...inRoom("FLOOR_2", "205호", [
    P("bed", 52, 62), P("nightstand", 110, 20),
    P("bookshelf", 250, 18), P("bookshelf", 380, 18),
    P("desk", 315, 110, 0, { label: "작가의 책상", lines: ["원고 첫 장에 '향수'라는 제목이 적혀 있다.", "타자기 리본이 새것이다."] }),
    P("chair", 315, 150),
    P("wardrobe", -60, 22), P("sofa", -26, 250, 90), P("round_table", -90, 250), P("plant", 20, -20),
  ]),
  ...inRoom("FLOOR_2", "창고", [
    P("shelf", 80, 20), P("shelf", 210, 20), P("shelf", 340, 20), P("shelf", 470, 20), P("shelf", 600, 20),
    P("shelf", 20, 160, 270), P("shelf", -20, 160, 90),
    P("crate", 120, 140), P("crate", 168, 140), P("crate", 120, 188),
    P("crate", 560, 140, 0, { id: "furn-store-crate", label: "2층 창고 상자" }), P("crate", 608, 140), P("crate", 608, 188),
  ]),
  ...inRoom("FLOOR_2", "206호", guestRoom(), { mirror: true }),
  // ───── 3층 ─────
  ...inRoom("FLOOR_3", "301호", guestRoom()),
  ...inRoom("FLOOR_3", "302호", guestRoom([P("desk", -26, 190, 90, { id: "furn-302-desk", label: "302호 책상" })], ["desk"]), { mirror: true }),
  ...inRoom("FLOOR_3", "303호", guestRoom()),
  ...inRoom("FLOOR_3", "304호", guestRoom(), { mirror: true }),
  ...inRoom("FLOOR_3", "305호", [
    P("bed", 52, 62), P("nightstand", 110, 20), P("wardrobe", -60, 22),
    P("shelf", 20, 230, 270, { id: "furn-305-shelf", label: "305호 선반" }),
    P("table", -90, 250), P("plant", -20, -20),
  ]),
  ...inRoom("FLOOR_3", "세탁실", [
    P("dryer", 60, 30), P("dryer", 124, 30), P("dryer", 188, 30),
    P("dryer", -60, 30), P("dryer", -124, 30),
    P("washer", 300, 30, 0, { id: "furn-laundry-washer" }),
    P("table", 100, 230, 0, { label: "빨래 개는 탁자", lines: ["누군가 개다 만 셔츠가 있다.", "세제 냄새가 진하다."] }),
    P("basin", -20, 230, 90),
  ]),
  ...inRoom("FLOOR_3", "306호", guestRoom([], ["sofa", "table"]), { mirror: true }),
  ...inRoom("FLOOR_3", "의무실", [
    P("hospital_bed", 50, 70), P("hospital_bed", 140, 70),
    P("med_cabinet", 300, 17, 0, { id: "furn-clinic-med", label: "의무실 약장" }),
    P("basin", 400, 20),
    P("desk", -26, 190, 90), P("chair", -66, 190),
    P("plant", 20, -20),
  ]),
  // ───── 4층 ─────
  ...inRoom("FLOOR_4", "401호", guestRoom()),
  ...inRoom("FLOOR_4", "402호", guestRoom([P("safe", 340, 22, 0, { id: "furn-402-safe", label: "402호 금고" })]), { mirror: true }),
  ...inRoom("FLOOR_4", "403호", guestRoom()),
  ...inRoom("FLOOR_4", "404호", guestRoom(), { mirror: true }),
  ...inRoom("FLOOR_4", "405호", guestRoom()),
  ...inRoom("FLOOR_4", "자료실", [
    P("bookshelf", 80, 18), P("bookshelf", 210, 18), P("bookshelf", 340, 18), P("bookshelf", 500, 18), P("bookshelf", 630, 18), P("bookshelf", 760, 18),
    P("bookshelf", 140, 130), P("bookshelf", 270, 130), P("bookshelf", 570, 130), P("bookshelf", 700, 130),
    P("table", 140, 250, 0, { label: "열람 탁자" }), P("table", 700, 250, 0, { label: "열람 탁자" }),
    P("chair", 140, 292), P("chair", 700, 292),
    P("reception", 420, 230, 0, { label: "사서 데스크", lines: ["대출 기록부의 한 장이 찢겨 있다.", "반납 도장이 오늘 날짜로 찍혀 있다."] }),
  ]),
  ...inRoom("FLOOR_4", "406호", guestRoom([P("suitcase", 140, 150, 0, { id: "furn-406-suitcase", label: "406호 짐가방" })]), { mirror: true }),
  // ───── 옥상 ─────
  ...inRoom("ROOFTOP", "501호 옥상 창고", [
    P("shelf", 80, 18), P("shelf", 210, 18), P("shelf", 340, 18),
    P("toolbox", 480, 20, 0, { id: "furn-501-toolbox", label: "501호 공구함" }),
    P("crate", 26, 150), P("crate", 26, 198), P("crate", 74, 150),
    P("crate", -26, 150), P("crate", -26, 198),
  ]),
  ...inRoom("ROOFTOP", "504호 배전반", [
    P("panel", 80, 14), P("panel", 180, 14), P("panel", 420, 14), P("panel", 520, 14),
    P("fuse_box", 300, 12, 0, { id: "furn-504-fuse" }),
    P("panel", 14, 180, 270), P("panel", -14, 180, 90),
  ]),
  // ───── 야외 ─────
  ...inRoom("OUTDOOR", "구내식당", [
    P("counter", 90, 22), P("stove", 200, 22), P("fridge", 260, 22),
    P("shelf", -70, 18, 0, { id: "furn-cafeteria-shelf", label: "식당 주방 선반" }),
    P("round_table", 90, 200), P("round_table", 210, 200), P("round_table", -90, 200), P("round_table", -210, 200),
  ]),
  ...inRoom("OUTDOOR", "경비실", [
    P("locker", 80, 18, 0, { id: "furn-guard-locker", label: "경비실 캐비닛" }),
    P("cctv", 330, 24), P("chair", 330, 62),
    P("bed", -40, 62), P("table", -120, 240), P("plant", 20, -20),
  ]),
  ...inRoom("OUTDOOR", "커피숍", [
    P("counter", 120, 22, 0, { label: "커피 바" }), P("coffee_machine", 230, 18),
    P("shelf", -70, 18, 0, { id: "furn-coffee-shelf", label: "커피숍 창고 선반" }),
    P("round_table", 90, 220), P("round_table", 210, 220), P("round_table", -90, 220), P("plant", -20, -20),
  ]),
];

const OPEN_FURNITURE: FurnitureDef[] = [
  // 실내 복도: 엘리베이터 옆 자판기·화분 (벽에 붙임)
  ...(["FLOOR_1", "FLOOR_2", "FLOOR_3", "FLOOR_4"] as FloorId[]).flatMap((floor) => at(floor, [
    P("vending", 1080, 522),
    P("plant", 1300, 516),
    P("bench", 600, 972, 0, { label: "복도 벤치" }),
    P("plant", 44, 524),
    P("plant", 2356, 524),
  ])),
  // 1층 로비: 우편함, 정문 옆 화분
  ...at("FLOOR_1", [
    P("mailbox", 776, 1250, 270),
    P("plant", 980, 1452), P("plant", 1420, 1452),
    P("sofa", 1612, 1250, 90, { label: "로비 소파" }),
  ]),
  // 옥상
  ...at("ROOFTOP", [
    P("water_tank", 600, 900), P("ac_unit", 1700, 640), P("ac_unit", 1790, 640), P("ac_unit", 1880, 640),
    P("bench", 1200, 1200, 0, { label: "옥상 벤치" }), P("bench", 1800, 1200), P("plant", 1050, 524), P("plant", 1350, 524),
  ]),
  // 야외: 주차장 차, 분수 광장
  ...at("OUTDOOR", [
    P("car", 140, 200), P("car", 260, 200), P("car", 500, 200), P("car", 620, 200),
    P("car", 1780, 200), P("car", 1900, 200), P("car", 2140, 200), P("car", 2260, 200),
    P("fountain", 1200, 440),
    P("bench", 960, 560), P("bench", 1440, 560),
    P("vending", 1560, 80),
  ]),
];

export const FURNITURE: FurnitureDef[] = [...ROOM_FURNITURE, ...OPEN_FURNITURE, ...HYANGSU_FURNITURE, ...SAJOE_FURNITURE];
const BY_ID = new Map(FURNITURE.map((item) => [item.id, item]));

export function findFurniture(id: string): FurnitureDef | undefined {
  return BY_ID.get(id);
}

/** 기능 시설: 가구 앞에 서서 E 키로 쓴다. 추리대만 로비 한가운데 단독으로 있다. */
const LANDMARK_LIST: Array<Omit<Landmark, "x" | "y" | "floor"> & Partial<Pick<Landmark, "x" | "y" | "floor">>> = [
  { id: "deduction", floor: "FLOOR_1", kind: "deduction", x: 1200, y: 780, label: "추리대" },
  { id: "laundry", kind: "laundry", furniture: "furn-laundry-washer", label: "세탁기" },
  { id: "fuse", kind: "fuse", furniture: "furn-504-fuse", label: "배전반" },
  { id: "breaker", kind: "breaker", furniture: "furn-admin-breaker", label: "차단기" },
  { id: "sink", kind: "sink", furniture: "furn-admin-basin", label: "관리실 세면대" },
  { id: "sink-wc", kind: "sink", furniture: "furn-wc-basin", label: "화장실 세면대" },
  { id: "cctv", kind: "cctv", furniture: "furn-admin-cctv", label: "관리실 CCTV" },
  ...HYANGSU_LANDMARKS,
  ...SAJOE_LANDMARKS,
];

export const LANDMARKS: Landmark[] = LANDMARK_LIST.map((mark) => {
  if (!mark.furniture) return mark as Landmark;
  const furniture = findFurniture(mark.furniture);
  if (!furniture) throw new Error(`시설 ${mark.id}: 가구 ${mark.furniture} 가 없습니다.`);
  const front = furnitureFront(furniture, 20);
  return { ...mark, floor: furniture.floor, x: front.x, y: front.y };
});

for (const zone of Object.values(ZONES)) {
  registerSolids(zone.id, FURNITURE.filter((item) => item.floor === zone.id && item.solid).map((item) => item.rect));
}
