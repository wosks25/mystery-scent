import type { FloorId } from "./types";
import { ZONES, registerSolids, type Landmark, type Room, type Wall } from "./world";

/**
 * 가구: 방 성격에 맞게 벽에 붙여 배치한다.
 * - solid 가구는 이동을 막는다(서버·클라이언트 같은 moveBody 규칙). 시야는 막지 않는다.
 * - E 키로 살펴보면 대사(lines)가 나온다. 파밍 지점(FARM_SPOTS.furniture)이 붙은 가구는 파밍이 우선.
 * 회전(rot)은 그림 기준: 0 이면 등이 위쪽 벽, 90 이면 오른쪽 벽, 180 아래쪽, 270 왼쪽 벽에 붙는다.
 */

export type FurnitureKind =
  | "bed" | "nightstand" | "wardrobe" | "dresser" | "desk" | "chair" | "tv" | "sofa" | "table" | "round_table"
  | "bookshelf" | "fridge" | "counter" | "stove" | "toilet" | "partition" | "basin" | "shelf" | "crate" | "cabinet"
  | "med_cabinet" | "hospital_bed" | "safe" | "plant" | "car" | "fountain" | "bench" | "vending" | "reception"
  | "locker" | "cctv" | "toolbox" | "suitcase" | "dryer" | "mailbox" | "water_tank" | "ac_unit" | "panel"
  | "coffee_machine" | "rug" | "washer" | "breaker_box" | "fuse_box";

export type Rot = 0 | 90 | 180 | 270;

interface KindInfo {
  /** rot 0 기준 가로·세로 */
  w: number;
  h: number;
  solid: boolean;
  /** 기본 이름. 빈 문자열이면 살펴보기 대상이 아니다. */
  label: string;
  lines: string[];
}

export const FURNITURE_KINDS: Record<FurnitureKind, KindInfo> = {
  bed: { w: 72, h: 110, solid: true, label: "침대", lines: ["이불이 흐트러져 있다. 누군가 방금까지 누워 있었던 것 같다.", "베개 밑에는 아무것도 없다.", "침대 밑을 들여다봤지만 먼지뿐이다."] },
  nightstand: { w: 34, h: 32, solid: true, label: "협탁", lines: ["스탠드 불이 켜져 있다.", "서랍 안에 구겨진 영수증이 있다. 날짜는 오늘이다."] },
  wardrobe: { w: 96, h: 40, solid: true, label: "옷장", lines: ["옷걸이에 코트 몇 벌이 걸려 있다.", "옷장 안에서 희미한 향수 냄새가 난다."] },
  dresser: { w: 72, h: 36, solid: true, label: "서랍장", lines: ["서랍마다 양말과 속옷이 가지런하다.", "맨 아래 서랍이 잘 안 열린다."] },
  desk: { w: 96, h: 48, solid: true, label: "책상", lines: ["펼쳐진 노트에 알아보기 힘든 메모가 있다.", "펜 한 자루가 굴러다닌다."] },
  chair: { w: 28, h: 28, solid: false, label: "", lines: [] },
  tv: { w: 80, h: 22, solid: true, label: "텔레비전", lines: ["뉴스에서 이 건물 근처 정전 소식이 나온다.", "화면에 노이즈만 지직거린다."] },
  sofa: { w: 120, h: 48, solid: true, label: "소파", lines: ["쿠션 사이에 동전 몇 개가 끼어 있다.", "가죽이 아직 따뜻하다."] },
  table: { w: 84, h: 56, solid: true, label: "탁자", lines: ["식은 찻잔 두 개가 놓여 있다.", "탁자 위에 물 자국이 남아 있다."] },
  round_table: { w: 60, h: 60, solid: true, label: "원탁", lines: ["누군가 먹다 남긴 음식이 있다.", "의자 하나가 비뚤게 빠져 있다."] },
  bookshelf: { w: 120, h: 32, solid: true, label: "책장", lines: ["추리소설이 빼곡하다. 한 권이 거꾸로 꽂혀 있다.", "먼지 쌓인 앨범 사이에 사진 한 장이 비어 있다."] },
  fridge: { w: 48, h: 44, solid: true, label: "냉장고", lines: ["우유 유통기한이 지났다.", "냉장고가 웅웅 소리를 낸다."] },
  counter: { w: 160, h: 44, solid: true, label: "조리대", lines: ["도마 위에 칼자국이 가득하다.", "행주가 아직 축축하다."] },
  stove: { w: 56, h: 44, solid: true, label: "가스레인지", lines: ["냄비 속 국이 식어 있다.", "가스 밸브는 잠겨 있다."] },
  toilet: { w: 36, h: 44, solid: true, label: "변기", lines: ["물이 잘 내려가지 않는다.", "칸막이에 낙서가 있다: '향수 냄새를 조심해'"] },
  partition: { w: 8, h: 96, solid: true, label: "", lines: [] },
  basin: { w: 56, h: 36, solid: true, label: "세면대", lines: ["거울에 김이 서려 있다.", "수도꼭지에서 물이 똑똑 떨어진다."] },
  shelf: { w: 120, h: 36, solid: true, label: "선반", lines: ["상자와 공구가 어지럽게 쌓여 있다.", "선반 한 칸이 비어 있다. 최근에 뭔가 꺼낸 것 같다."] },
  crate: { w: 44, h: 44, solid: true, label: "상자", lines: ["낡은 신문지가 가득하다.", "테이프가 뜯겨 있다."] },
  cabinet: { w: 64, h: 36, solid: true, label: "보관함", lines: ["서류철이 순서대로 꽂혀 있다.", "자물쇠가 망가져 있다."] },
  med_cabinet: { w: 80, h: 30, solid: true, label: "약장", lines: ["약병 몇 개의 라벨이 떼어져 있다.", "진통제와 붕대가 있다."] },
  hospital_bed: { w: 64, h: 110, solid: true, label: "병상", lines: ["시트가 새로 갈려 있다.", "침대 난간에 이름표가 걸려 있다."] },
  safe: { w: 46, h: 40, solid: true, label: "금고", lines: ["다이얼이 돌아가 있다.", "묵직하다."] },
  plant: { w: 28, h: 28, solid: true, label: "화분", lines: ["잎이 시들어 있다.", "화분 흙이 최근에 파헤쳐진 흔적이 있다."] },
  car: { w: 76, h: 150, solid: true, label: "자동차", lines: ["문이 잠겨 있다.", "보닛이 아직 따뜻하다. 방금 누가 타고 왔다."] },
  fountain: { w: 200, h: 200, solid: true, label: "분수대", lines: ["바닥에 동전이 반짝인다.", "물소리가 다른 소리를 덮는다."] },
  bench: { w: 100, h: 28, solid: true, label: "벤치", lines: ["누군가 두고 간 신문이 있다.", "페인트가 벗겨져 있다."] },
  vending: { w: 56, h: 40, solid: true, label: "자판기", lines: ["동전을 넣었지만 아무것도 나오지 않는다.", "커피가 품절이다."] },
  reception: { w: 180, h: 48, solid: true, label: "안내 데스크", lines: ["방문객 명부의 마지막 줄이 지워져 있다.", "호출벨이 놓여 있다."] },
  locker: { w: 120, h: 36, solid: true, label: "사물함", lines: ["이름표가 붙은 사물함이 줄지어 있다.", "한 칸이 살짝 열려 있다."] },
  cctv: { w: 120, h: 44, solid: true, label: "CCTV 모니터", lines: ["화면 몇 개가 꺼져 있다. 녹화 기록이 지워진 것 같다.", "복도에는 아무도 보이지 않는다."] },
  toolbox: { w: 72, h: 40, solid: true, label: "공구함", lines: ["렌치와 드라이버가 있다.", "망치 자리가 비어 있다."] },
  suitcase: { w: 56, h: 36, solid: true, label: "짐가방", lines: ["항공 태그가 붙어 있다.", "지퍼가 반쯤 열려 있다."] },
  dryer: { w: 56, h: 56, solid: true, label: "건조기", lines: ["건조기가 돌아가고 있다.", "보풀 필터에 붉은 실밥이 끼어 있다."] },
  mailbox: { w: 120, h: 28, solid: true, label: "우편함", lines: ["호수별 우편함이다. 102호 칸에 편지가 쌓여 있다.", "광고 전단지뿐이다."] },
  water_tank: { w: 150, h: 150, solid: true, label: "물탱크", lines: ["녹슨 사다리가 붙어 있다.", "안에서 물 흐르는 소리가 난다."] },
  ac_unit: { w: 72, h: 56, solid: true, label: "실외기", lines: ["뜨거운 바람이 나온다.", "팬이 덜컹거린다."] },
  panel: { w: 80, h: 28, solid: true, label: "전기 패널", lines: ["'고압 주의' 경고문이 붙어 있다.", "스위치 하나가 내려가 있다."] },
  coffee_machine: { w: 48, h: 36, solid: true, label: "커피 머신", lines: ["원두 향이 진하다.", "컵 하나가 기계 아래 놓여 있다."] },
  rug: { w: 120, h: 80, solid: false, label: "", lines: [] },
  // 기능 시설 (상호작용은 LANDMARKS 가 맡는다)
  washer: { w: 60, h: 56, solid: true, label: "", lines: [] },
  breaker_box: { w: 44, h: 24, solid: true, label: "", lines: [] },
  fuse_box: { w: 48, h: 24, solid: true, label: "", lines: [] },
};

export interface FurnitureDef {
  id: string;
  floor: FloorId;
  kind: FurnitureKind;
  /** 중심 좌표 */
  x: number;
  y: number;
  rot: Rot;
  label: string;
  lines: string[];
  solid: boolean;
  /** 실제 차지하는 사각형 (회전 반영) */
  rect: Wall;
  /** 가구 앞(사람이 서는 쪽) 방향 단위 벡터 */
  front: { x: number; y: number };
}

interface Place {
  kind: FurnitureKind;
  /** 방 안쪽 기준 좌표. 음수면 반대쪽 끝에서 잰다. */
  x: number;
  y: number;
  rot?: Rot;
  id?: string;
  label?: string;
  lines?: string[];
}

const P = (kind: FurnitureKind, x: number, y: number, rot: Rot = 0, extra: Partial<Place> = {}): Place => ({ kind, x, y, rot, ...extra });

const FRONT: Record<Rot, { x: number; y: number }> = {
  0: { x: 0, y: 1 },
  90: { x: -1, y: 0 },
  180: { x: 0, y: -1 },
  270: { x: 1, y: 0 },
};

function sizeOf(kind: FurnitureKind, rot: Rot): { w: number; h: number } {
  const k = FURNITURE_KINDS[kind];
  return rot === 90 || rot === 270 ? { w: k.h, h: k.w } : { w: k.w, h: k.h };
}

function make(floor: FloorId, place: Place, x: number, y: number, rot: Rot, index: number): FurnitureDef {
  const info = FURNITURE_KINDS[place.kind];
  const size = sizeOf(place.kind, rot);
  return {
    id: place.id ?? `${floor}:${place.kind}:${Math.round(x)}:${Math.round(y)}:${index}`,
    floor,
    kind: place.kind,
    x,
    y,
    rot,
    label: place.label ?? info.label,
    lines: place.lines ?? info.lines,
    solid: info.solid,
    rect: { x: x - size.w / 2, y: y - size.h / 2, w: size.w, h: size.h },
    front: FRONT[rot],
  };
}

const MIRROR_X: Record<Rot, Rot> = { 0: 0, 90: 270, 180: 180, 270: 90 };
const FLIP_Y: Record<Rot, Rot> = { 0: 180, 90: 90, 180: 0, 270: 270 };

/**
 * 방 하나에 가구를 놓는다. 좌표는 "문이 아래쪽" 기준(위쪽 방 줄)으로 적고,
 * 아래쪽 방 줄(문이 위쪽)은 위아래를 뒤집어 같은 배치가 자연스럽게 맞는다.
 */
function inRoom(floor: FloorId, name: string, places: Place[], opts: { mirror?: boolean } = {}): FurnitureDef[] {
  const room = ZONES[floor].rooms.find((item) => item.name === name);
  if (!room) throw new Error(`가구 배치: ${floor} ${name} 방이 없습니다.`);
  const inner = interior(room);
  const flip = room.door === "top";
  return places.map((place, index) => {
    let ix = place.x < 0 ? inner.w + place.x : place.x;
    let iy = place.y < 0 ? inner.h + place.y : place.y;
    let rot = place.rot ?? 0;
    if (opts.mirror) {
      ix = inner.w - ix;
      rot = MIRROR_X[rot];
    }
    if (flip) {
      iy = inner.h - iy;
      rot = FLIP_Y[rot];
    }
    return make(floor, place, inner.x + ix, inner.y + iy, rot, index);
  });
}

/** 방이 아닌 곳(복도·야외)에 절대 좌표로 놓는다. */
function at(floor: FloorId, places: Place[]): FurnitureDef[] {
  return places.map((place, index) => make(floor, place, place.x, place.y, place.rot ?? 0, index));
}

function interior(room: Room): { x: number; y: number; w: number; h: number } {
  const t = room.door ? 20 : 0;
  return { x: room.x + t, y: room.y + t, w: room.w - t * 2, h: room.h - t * 2 };
}

/** 객실 기본 배치 (안쪽 513 x 436 기준, 문은 아래 가운데) */
function guestRoom(extra: Place[] = [], skip: FurnitureKind[] = []): Place[] {
  const base: Place[] = [
    P("bed", 52, 62),
    P("nightstand", 110, 20),
    P("tv", 230, 13),
    P("wardrobe", -60, 22),
    P("desk", -26, 190, 90),
    P("chair", -66, 190),
    P("sofa", 26, 290, 270),
    P("table", 100, 290),
    P("rug", 250, 200),
    P("plant", -20, -20),
  ];
  return [...base.filter((p) => !skip.includes(p.kind)), ...extra];
}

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
    P("cctv", 280, 24),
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

export const FURNITURE: FurnitureDef[] = [...ROOM_FURNITURE, ...OPEN_FURNITURE];
const BY_ID = new Map(FURNITURE.map((item) => [item.id, item]));

export function findFurniture(id: string): FurnitureDef | undefined {
  return BY_ID.get(id);
}

/** 가구 앞에 사람이 서는 지점 (파밍·세면대 위치 계산용) */
export function furnitureFront(def: FurnitureDef, gap = 26): { x: number; y: number } {
  const depth = def.front.x !== 0 ? def.rect.w : def.rect.h;
  return { x: def.x + def.front.x * (depth / 2 + gap), y: def.y + def.front.y * (depth / 2 + gap) };
}

/** 플레이어와 가구 사각형 가장자리 사이 거리 */
export function distanceToFurniture(def: FurnitureDef, x: number, y: number): number {
  const cx = Math.max(def.rect.x, Math.min(x, def.rect.x + def.rect.w));
  const cy = Math.max(def.rect.y, Math.min(y, def.rect.y + def.rect.h));
  return Math.hypot(x - cx, y - cy);
}

/** 기능 시설: 가구 앞에 서서 E 키로 쓴다. 추리대만 로비 한가운데 단독으로 있다. */
const LANDMARK_LIST: Array<Omit<Landmark, "x" | "y" | "floor"> & Partial<Pick<Landmark, "x" | "y" | "floor">>> = [
  { id: "deduction", floor: "FLOOR_1", kind: "deduction", x: 1200, y: 780, label: "추리대" },
  { id: "laundry", kind: "laundry", furniture: "furn-laundry-washer", label: "세탁기" },
  { id: "fuse", kind: "fuse", furniture: "furn-504-fuse", label: "배전반" },
  { id: "breaker", kind: "breaker", furniture: "furn-admin-breaker", label: "차단기" },
  { id: "sink", kind: "sink", furniture: "furn-admin-basin", label: "관리실 세면대" },
  { id: "sink-wc", kind: "sink", furniture: "furn-wc-basin", label: "화장실 세면대" },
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
