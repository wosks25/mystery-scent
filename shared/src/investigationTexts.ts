import type { FloorId } from "./types";
import type { TraceKind } from "./traces";
import { ZONES, mapOfFloor } from "./world";

/**
 * 《추리게임: 향수》 전용 조사 문구. 원작 문구와 겹치지 않게 새로 썼다.
 * 시체상태·독판별 문구는 직업과 상관없이 같다. 직업은 도구를 쓸 수 있는지만 정한다.
 */

/** 시체상태 (의사·의대생·경찰 공통) */
export const CORPSE_STATE_TEXTS: Record<TraceKind, string> = {
  gun: "상반신 곳곳에 탄환이 박히거나 관통한 상처가 남아 있다.",
  crossbow: "흉부 깊숙이 굵은 화살대가 꽂힌 채 굳어 있다.",
  blunt: "머리와 몸 곳곳에 묵직한 타격으로 생긴 시퍼런 멍이 퍼져 있다.",
  strangle: "목둘레를 따라 선명한 압박 자국과 짙은 울혈이 남아 있다.",
  blade: "예리한 날에 깊게 찔린 자상이 여러 군데 확인된다.",
  slash: "날카로운 무언가에 길게 그인 절창이 뚜렷하다.",
  saw: "톱니에 갈려 거칠게 찢어진 상처가 들쭉날쭉하게 이어져 있다.",
  wire: "목이 가는 줄에 깊게 파여 거의 끊어질 듯 절단되어 있다.",
  bomb: "옷가지와 피부가 열기에 까맣게 그을리고 매캐한 탄내가 배어 있다.",
  none: "겉으로 드러난 외상이나 뚜렷한 출혈 흔적은 보이지 않는다.",
};

/** 독판별 (의사 전용) */
export const POISON_TEST_TEXTS: Record<"cyanide" | "strychnine" | "ttx" | "acetylcholine" | "dry_ice" | "none", string> = {
  cyanide: "청산계 독성 반응이 검출되었다. 급성 심정지가 사인으로 보인다.",
  strychnine: "스트리크닌 성분이 확인되었다. 극심한 경련 끝에 호흡이 멎은 흔적이다.",
  ttx: "테트로도톡신 반응이 나타났다. 전신 마비와 호흡 부전으로 사망한 것으로 보인다.",
  acetylcholine: "과도한 아세틸콜린 반응이 검출되었다. 급격한 서맥과 기관지 수축에 따른 호흡 정지가 사인으로 보인다.",
  dry_ice: "고농도 이산화탄소 노출에 따른 산소 결핍 질식 소견이 나온다.",
  none: "체내에서 특이 독극물 성분은 검출되지 않았다.",
};

/** 돋보기 장소 유형: 세 맵의 모든 구역을 12가지로 나눈다. */
export type PlaceKind =
  | "classroom" | "playground"
  | "apt_room" | "rooftop" | "parking"
  | "pension_room" | "beach" | "ship"
  | "hallway" | "lobby" | "bathroom" | "storage";

/** 돋보기에서 구분하는 흔적: 찌르기·베기는 둘 다 칼집이라 "blade" 하나로 본다. */
export type SceneKind = "gun" | "crossbow" | "blade" | "blunt" | "strangle" | "wire" | "saw" | "bomb" | "none";

export function sceneKindOf(trace: TraceKind): SceneKind {
  return trace === "slash" ? "blade" : trace;
}

type SceneRow = Record<SceneKind, string>;

export const MAGNIFIER_TEXTS: Record<PlaceKind, SceneRow> = {
  // 사죄 (학교)
  classroom: {
    gun: "교탁 옆 바닥 틈새로 구릿빛 탄피 몇 개가 굴러 들어가 있다.",
    crossbow: "칠판 아래 분필 받침대 옆에 빗나간 화살깃 조각이 떨어져 있다.",
    blade: "책상 다리 아래쪽에 비어 있는 작은 칼집이 밀려 들어가 있다.",
    blunt: "의자 몇 개가 나뒹굴고 책상 모서리에 둔탁하게 찍힌 흠집이 남았다.",
    strangle: "사물함 아래 바닥에 찢어진 직물 조각과 떨어진 단추가 보인다.",
    bomb: "책상과 칠판까지 시커먼 그을음이 덮였고 매캐한 화약 냄새가 난다.",
    saw: "교탁 옆 바닥에 톱날에서 떨어져 나온 작은 금속 톱니 조각이 굴러다닌다.",
    wire: "책상과 의자가 어지럽게 밀려 있고 교탁 주변 물건이 흩어져 있다.",
    none: "책상 사이와 교탁 주변을 샅샅이 살폈지만 눈에 띄는 흔적은 없다.",
  },
  playground: {
    gun: "모래바닥 발자국 옆에 반쯤 파묻힌 탄피가 희미하게 번뜩인다.",
    crossbow: "철봉 근처 흙바닥에 부러진 화살대 조각이 꽂혀 있다.",
    blade: "스탠드 계단 틈새에 흙이 묻은 얇은 칼집이 끼어 있다.",
    blunt: "모래가 거칠게 파헤쳐져 있고 격렬히 엉킨 발자국이 어지럽다.",
    strangle: "구령대 옆 흙바닥에 길게 끌린 자국과 뜯겨 나간 천 조각이 있다.",
    bomb: "바닥 흙이 둥글게 패인 채 검게 탔고 주변에 파편이 흩어져 있다.",
    saw: "모래바닥 위에 부서진 톱니 조각이 햇빛을 받아 희미하게 번뜩인다.",
    wire: "모래바닥이 어지럽게 파헤쳐져 있고 주변 흙이 흩어져 있다.",
    none: "넓은 운동장 바닥을 둘러보았으나 특이한 단서는 보이지 않는다.",
  },
  // 맨션 (아파트 건물)
  apt_room: {
    gun: "소파 밑 그림자 사이로 금속 탄피 몇 개가 굴러 들어가 있다.",
    crossbow: "벽장 문짝에 화살이 스치고 지나간 깊은 흠집이 파여 있다.",
    blade: "테이블 다리 옆에 미끄러져 들어간 좁은 칼집이 눈에 띈다.",
    blunt: "거실 집기가 쓰러져 있고 바닥에 무언가 세게 내리친 자국이 있다.",
    strangle: "러그가 한쪽으로 크게 밀려 있고 옆에 끊어진 단추가 굴러다닌다.",
    bomb: "벽지와 가구가 온통 새까맣게 그을렸고 매운 연기가 가시지 않았다.",
    saw: "소파 옆 바닥 틈에 부서진 톱니 조각이 끼어 있고 기름 냄새가 난다.",
    wire: "거실 가구가 비뚤어지고 소품이 바닥에 흩어져 있다.",
    none: "가구 밑과 방 구석을 훑어보았으나 특별한 단서는 나오지 않았다.",
  },
  rooftop: {
    gun: "난간 아래 콘크리트 바닥 틈새에 탄피가 끼어 있다.",
    crossbow: "물탱크 옆 시멘트 바닥에 부러진 화살 꼬리가 굴러다닌다.",
    blade: "배전반 아래 구석에 날붙이용 칼집이 떨어져 있다.",
    blunt: "옥상 바닥에 긁힌 자국과 누군가 심하게 뒤엉킨 흔적이 남았다.",
    strangle: "환풍기 옆 바닥에 찢어진 끈 조각과 단추가 바람에 흔들린다.",
    bomb: "시멘트 바닥이 시커멓게 탔고 난간까지 열기에 그을려 있다.",
    saw: "난간 아래 콘크리트 바닥에 부러진 톱니 몇 개가 흩어져 있다.",
    wire: "옥상 구석의 물건들이 쓰러져 있고 바닥이 어지럽게 쓸려 있다.",
    none: "바람 부는 옥상 구석구석을 살폈으나 특이한 흔적은 없다.",
  },
  parking: {
    gun: "아스팔트 주차선 옆으로 튕겨 나온 탄피가 선명하게 보인다.",
    crossbow: "콘크리트 기둥 옆 바닥에 화살깃 조각이 떨어져 있다.",
    blade: "배수구 덮개 근처 아스팔트 위에 어두운 칼집이 떨어져 있다.",
    blunt: "바닥 흙먼지가 거칠게 쓸려 있고 둔탁한 충격 흔적이 남아 있다.",
    strangle: "화단 가장자리에 뜯겨 나간 옷감 조각과 끌린 자국이 보인다.",
    bomb: "아스팔트 위로 짙은 그을음이 번졌고 매캐한 냄새가 감돈다.",
    saw: "아스팔트 위에 톱날에서 떨어진 작은 톱니 조각이 굴러다닌다.",
    wire: "바닥 먼지가 어지럽게 쓸려 있고 주변 물건이 흐트러져 있다.",
    none: "주차 구획과 건물 외벽을 확인했으나 눈에 띄는 단서는 없다.",
  },
  // 향수 (펜션·해변·여객선)
  pension_room: {
    gun: "침대 프레임 아래 원목 바닥에 탄피 몇 개가 굴러 들어가 있다.",
    crossbow: "나무 벽판에 빗나간 화살이 파고든 뾰족한 구멍이 남아 있다.",
    blade: "협탁 아래쪽 어두운 틈새에 작은 칼집이 떨어져 있다.",
    blunt: "이불과 협탁 소품이 바닥에 흩어져 있고 몸싸움 흔적이 역력하다.",
    strangle: "침대 시트가 거칠게 구겨져 있고 바닥에 찢어진 섬유 조각이 보인다.",
    bomb: "나무 벽면과 침구까지 시커멓게 탔고 지독한 탄내가 진동한다.",
    saw: "원목 바닥 틈새에 부서진 톱니 조각과 톱밥 같은 가루가 끼어 있다.",
    wire: "침구와 협탁 소품이 어지럽게 흐트러져 있다.",
    none: "침대 밑과 옷장 주변을 확인했지만 별다른 흔적은 보이지 않는다.",
  },
  beach: {
    gun: "젖은 모래 위에 탄피가 파묻힌 채 가장자리만 살짝 드러나 있다.",
    crossbow: "파도에 밀려온 자갈 사이로 부러진 화살깃 조각이 눈에 띈다.",
    blade: "모래에 반쯤 덮인 칼집 끝부분이 발끝에 걸린다.",
    blunt: "고운 모래밭이 깊게 패어 있고 여럿이 뒹군 듯한 흔적이 남았다.",
    strangle: "모래 위로 길게 끌린 자국 끝에 찢어진 천 조각이 떨어져 있다.",
    bomb: "모래가 열기에 검게 그을려 굳어 있고 주변에 잿가루가 흩어져 있다.",
    saw: "젖은 모래에 반쯤 묻힌 부서진 톱니 조각이 눈에 띈다.",
    wire: "모래가 어지럽게 파헤쳐지고 주변이 엉망으로 흐트러져 있다.",
    none: "모래사장과 해안선을 훑어보았지만 특이할 만한 흔적은 없다.",
  },
  ship: {
    gun: "철제 갑판 이음새 홈에 탄피 몇 개가 끼어 있다.",
    crossbow: "구명장비 함 옆 철판에 화살촉이 튕겨 나간 날카로운 긁힘이 있다.",
    blade: "선실 출입구 문턱 안쪽에 미끄러진 칼집이 떨어져 있다.",
    blunt: "밧줄과 갑판 집기가 흩어져 있고 격렬히 부딪힌 흔적이 남았다.",
    strangle: "난간 아래 갑판에 뜯긴 옷감 조각과 단추가 굴러가 있다.",
    bomb: "철제 벽면 페인트가 검게 그을려 들떴고 매캐한 냄새가 남아 있다.",
    saw: "철제 갑판 이음새 홈에 부러진 톱니 조각이 끼어 있다.",
    wire: "갑판 집기가 비뚤어지고 주변이 어지럽게 흐트러져 있다.",
    none: "선실과 갑판 주변을 둘러보았으나 별다른 단서는 발견되지 않았다.",
  },
  // 세 맵 공용
  hallway: {
    gun: "벽면 걸레받이 구석에 튕겨 나간 탄피 몇 개가 흩어져 있다.",
    crossbow: "복도 벽지 한쪽이 뾰족하게 파여 있고 바닥에 화살깃이 있다.",
    blade: "복도 모퉁이 벽 아래에 얇은 칼집이 흘려져 있다.",
    blunt: "벽면에 무언가 부딪힌 움푹한 자국과 어지러운 발자국이 남았다.",
    strangle: "복도 바닥에 격하게 버틴 쓸림 자국과 찢어진 옷감 조각이 남았다.",
    bomb: "복도 양쪽 벽과 천장이 검게 그을렸고 탄내가 짙게 배어 있다.",
    saw: "복도 걸레받이 구석에 부서진 톱니 조각이 튕겨 나가 있다.",
    wire: "복도 벽 쪽 물건이 쓰러져 있고 바닥이 어지럽게 쓸려 있다.",
    none: "긴 복도를 따라 살펴보았지만 의심스러운 흔적은 발견되지 않았다.",
  },
  lobby: {
    gun: "안내 데스크와 기둥 사이 바닥에 탄피가 흩어져 반짝인다.",
    crossbow: "식탁 옆 기둥에 화살촉이 스치고 지나간 날카로운 자국이 남았다.",
    blade: "쓰러진 의자 뒤편 바닥에서 비어 있는 칼집이 발견되었다.",
    blunt: "테이블 위 물건들이 바닥에 쏟아져 사방이 심하게 어지럽혀져 있다.",
    strangle: "식탁보가 길게 잡아당겨져 있고 의자 밑에 찢어진 천 조각이 있다.",
    bomb: "넓은 홀 천장까지 검은 그을음이 번졌고 부서진 파편이 널려 있다.",
    saw: "기둥 아래 바닥에서 부서진 톱니 조각이 반짝인다.",
    wire: "테이블과 의자가 밀려 있고 주변이 어지럽게 흐트러져 있다.",
    none: "넓은 홀과 테이블 아래를 둘러보았지만 단서로 볼 만한 것은 없다.",
  },
  bathroom: {
    gun: "타일 바닥 배수구 옆에 물기가 묻은 탄피가 굴러 있다.",
    crossbow: "타일 벽면 귀퉁이가 깨져 있고 바닥에 부러진 화살깃이 있다.",
    blade: "세면대 배관 아래 타일 위에 칼집 하나가 놓여 있다.",
    blunt: "물기가 사방으로 튀어 있고 칸막이 문에 세게 부딪힌 자국이 남았다.",
    strangle: "젖은 타일 바닥에 발이 미끄러진 자국과 찢어진 천 조각이 붙어 있다.",
    bomb: "흰 타일과 거울에 시커먼 그을음이 꼈고 좁은 공간에 탄내가 가득하다.",
    saw: "타일 바닥 배수구 옆에 부서진 톱니 조각이 물기에 젖어 있다.",
    wire: "물기가 튀어 있고 칸막이 주변이 어지럽게 흐트러져 있다.",
    none: "세면대 밑과 칸막이 안쪽까지 살폈지만 특이한 흔적은 없다.",
  },
  storage: {
    gun: "먼지가 쌓인 선반 밑으로 탄피가 굴러 들어가 자국을 남겼다.",
    crossbow: "쌓아 둔 상자 옆면에 화살이 스치고 지나간 깊은 자국이 패여 있다.",
    blade: "종이 상자 틈새 바닥에서 비어 있는 칼집이 눈에 띈다.",
    blunt: "적재된 상자들이 무너져 내렸고 바닥 먼지가 심하게 흩어져 있다.",
    strangle: "먼지 바닥에 길게 끌린 흔적과 찢어진 섬유 조각이 남아 있다.",
    bomb: "상자와 선반이 검게 그을려 부서졌고 탄내가 코를 찌른다.",
    saw: "먼지 쌓인 바닥 선반 밑에 부서진 톱니 조각이 굴러 들어가 있다.",
    wire: "상자들이 비뚤어지고 바닥 먼지가 어지럽게 흩어져 있다.",
    none: "어두운 선반과 상자 사이를 뒤져보았지만 별다른 단서는 없다.",
  },
};

/** 방 이름으로 장소 유형을 고른다. 방의 placeKind 필드가 있으면 그것을 먼저 쓴다. */
function kindOfRoom(name: string, mapId: string, outdoor: boolean, shipFloor: boolean): PlaceKind {
  if (/화장실|세탁실/.test(name)) return "bathroom";
  if (shipFloor || name.includes("선착장")) return "ship";
  if (/창고|설비실|자료실/.test(name)) return "storage";
  if (/로비|휴게|식당|현관|홀|매점|커피숍|강당/.test(name)) return "lobby";
  if (mapId === "SAJOE") return outdoor && name === "운동장" ? "playground" : "classroom";
  if (mapId === "HYANGSU") return outdoor ? "beach" : "pension_room";
  if (name.includes("배전반")) return "rooftop";
  if (/주차장|광장/.test(name)) return "parking";
  return "apt_room";
}

/** 시체가 놓인 자리의 장소 유형 (방 밖이면 복도·야외로 본다) */
export function placeKindAt(floor: FloorId, x: number, y: number): PlaceKind {
  const zone = ZONES[floor];
  const map = mapOfFloor(floor);
  const outdoor = !!zone?.muddy;
  const shipFloor = floor === "H_SHIP";
  // 큰 구역(운동장) 안에 작은 방(체육창고)이 있을 수 있어 가장 작은 방을 고른다
  const room = zone?.rooms
    .filter((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)
    .sort((a, b) => a.w * a.h - b.w * b.h)[0];
  if (room) return room.placeKind ?? kindOfRoom(room.name, map.id, outdoor, shipFloor);
  if (shipFloor) return "ship";
  if (floor === "ROOFTOP") return "rooftop";
  if (outdoor) return map.id === "SAJOE" ? "playground" : map.id === "HYANGSU" ? "beach" : "parking";
  return "hallway";
}

/** 돋보기 현장 문구 */
export function magnifierText(floor: FloorId, x: number, y: number, trace: TraceKind): string {
  return MAGNIFIER_TEXTS[placeKindAt(floor, x, y)][sceneKindOf(trace)];
}
