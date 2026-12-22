import type { FloorId } from "./types";
import type { Room, Wall, Zone } from "./zonekit";

/**
 * 가구 공용 도구: 종류별 크기·대사, 방 안 배치(inRoom), 절대 좌표 배치(at), 객실 기본 배치.
 * 맵 데이터 파일(furniture.ts 의 현재 맵, maps/*.ts 의 원작 계승 맵)이 함께 쓴다.
 * 회전(rot)은 그림 기준: 0 이면 등이 위쪽 벽, 90 이면 오른쪽 벽, 180 아래쪽, 270 왼쪽 벽에 붙는다.
 */

export type FurnitureKind =
  | "bed" | "nightstand" | "wardrobe" | "dresser" | "desk" | "chair" | "tv" | "sofa" | "table" | "round_table"
  | "bookshelf" | "fridge" | "counter" | "stove" | "toilet" | "partition" | "basin" | "shelf" | "crate" | "cabinet"
  | "med_cabinet" | "hospital_bed" | "safe" | "plant" | "car" | "fountain" | "bench" | "vending" | "reception"
  | "locker" | "cctv" | "toolbox" | "suitcase" | "dryer" | "mailbox" | "water_tank" | "ac_unit" | "panel"
  | "coffee_machine" | "rug" | "washer" | "breaker_box" | "fuse_box"
  | "school_desk" | "lectern" | "blackboard" | "computer_desk" | "water_cooler" | "piano" | "lab_table" | "tree"
  | "stage" | "parasol" | "powder_keg" | "lifebuoy";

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
  // 학교·펜션·여객선 (원작 계승 맵)
  school_desk: { w: 44, h: 38, solid: true, label: "책상", lines: ["교과서 귀퉁이에 낙서가 가득하다.", "서랍에 먹다 남은 빵이 들어 있다."] },
  lectern: { w: 84, h: 40, solid: true, label: "교탁", lines: ["출석부가 펼쳐져 있다. 결석 표시가 하나 있다.", "분필 가루가 손에 묻는다."] },
  blackboard: { w: 200, h: 14, solid: true, label: "칠판", lines: ["지우다 만 글씨가 희미하게 남아 있다.", "'자습'이라고 크게 적혀 있다."] },
  computer_desk: { w: 96, h: 44, solid: true, label: "컴퓨터", lines: ["화면 보호기가 돌아가고 있다.", "검색 기록이 깨끗이 지워져 있다."] },
  water_cooler: { w: 36, h: 36, solid: true, label: "정수기", lines: ["물이 시원하다.", "종이컵이 하나 남아 있다."] },
  piano: { w: 110, h: 56, solid: true, label: "피아노", lines: ["건반 하나가 눌린 채 올라오지 않는다.", "악보가 중간에 펼쳐져 있다."] },
  lab_table: { w: 140, h: 56, solid: true, label: "실험대", lines: ["비커에 정체 모를 액체가 조금 남아 있다.", "가스 밸브는 잠겨 있다."] },
  tree: { w: 64, h: 64, solid: true, label: "나무", lines: ["가지 사이에 무언가 걸려 있다.", "나뭇잎이 바스락거린다."] },
  stage: { w: 300, h: 90, solid: true, label: "무대", lines: ["무대 커튼이 반쯤 열려 있다.", "마이크가 꺼져 있다."] },
  parasol: { w: 64, h: 64, solid: true, label: "파라솔", lines: ["모래가 잔뜩 쌓여 있다.", "누군가 모래를 파헤친 자국이 있다."] },
  powder_keg: { w: 48, h: 48, solid: true, label: "화약 상자", lines: ["'화기 엄금' 표시가 붙어 있다.", "뚜껑이 한 번 열렸다 닫힌 흔적이 있다."] },
  lifebuoy: { w: 40, h: 40, solid: true, label: "구명환", lines: ["줄이 끊어져 있다.", "바닷물에 젖어 있다."] },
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

export interface Place {
  kind: FurnitureKind;
  /** 방 안쪽 기준 좌표. 음수면 반대쪽 끝에서 잰다. */
  x: number;
  y: number;
  rot?: Rot;
  id?: string;
  label?: string;
  lines?: string[];
}

export const P = (kind: FurnitureKind, x: number, y: number, rot: Rot = 0, extra: Partial<Place> = {}): Place => ({ kind, x, y, rot, ...extra });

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
export function inRoom(zone: Zone, name: string, places: Place[], opts: { mirror?: boolean } = {}): FurnitureDef[] {
  const floor = zone.id;
  const room = zone.rooms.find((item) => item.name === name);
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
export function at(floor: FloorId, places: Place[]): FurnitureDef[] {
  return places.map((place, index) => make(floor, place, place.x, place.y, place.rot ?? 0, index));
}

export function interior(room: Room): { x: number; y: number; w: number; h: number } {
  const t = room.door ? 20 : 0;
  return { x: room.x + t, y: room.y + t, w: room.w - t * 2, h: room.h - t * 2 };
}

/** 객실 기본 배치 (안쪽 513 x 436 기준, 문은 아래 가운데) */
export function guestRoom(extra: Place[] = [], skip: FurnitureKind[] = []): Place[] {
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

/** 작은 객실(안쪽 폭 430 안팎) 기본 배치. 문은 아래 가운데. */
export function smallGuestRoom(extra: Place[] = [], skip: FurnitureKind[] = []): Place[] {
  const base: Place[] = [
    P("bed", 52, 62),
    P("nightstand", 110, 20),
    P("tv", 220, 13),
    P("wardrobe", -60, 22),
    P("desk", -26, 200, 90),
    P("chair", -66, 200),
    P("sofa", 26, 250, 270),
    P("table", 100, 250),
    P("rug", 230, 170),
    P("plant", -20, -20),
  ];
  return [...base.filter((p) => !skip.includes(p.kind)), ...extra];
}

/** 교실 배치: 칠판·교탁·학생 책상 4열 3줄 (가운데 통로). 문은 아래 가운데. */
export function classroom(extra: Place[] = []): Place[] {
  const desks: Place[] = [];
  for (const x of [70, 150, 280, 360]) for (const y of [130, 200, 270]) desks.push(P("school_desk", x, y));
  return [P("blackboard", 215, 7), P("lectern", 215, 52), ...desks, ...extra];
}

/** 화장실 배치: 안쪽 벽을 따라 칸막이 변기 3칸, 오른쪽 벽에 세면대 2개. */
export function restroom(extra: Place[] = []): Place[] {
  return [
    P("toilet", 40, 24), P("partition", 82, 48),
    P("toilet", 124, 24), P("partition", 166, 48),
    P("toilet", 208, 24), P("partition", 250, 48),
    P("basin", -20, 150, 90),
    ...extra,
  ];
}
