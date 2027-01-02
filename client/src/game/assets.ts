import { FURNITURE_KINDS, ZONES, type FloorId, type Room } from "@mystery/shared";
import type Phaser from "phaser";
import { CORPSE_FH, CORPSE_FW, LOOKS, PEOPLE_COLS, PEOPLE_FH, PEOPLE_FW, PEOPLE_PER_ROW } from "./peopleLooks";

/** tools/gen_assets.py 가 만든 client/public/assets 의 파일들 */
const TEXTURES = [
  "floor_wood", "floor_wood_dark", "floor_carpet_blue", "floor_carpet_red", "floor_carpet_green", "floor_carpet_purple",
  "floor_tile", "floor_tile_mint", "floor_lobby", "floor_hall", "floor_concrete", "floor_asphalt", "floor_grass", "floor_cobble",
  "floor_sand", "floor_water", "floor_deck", "floor_linoleum", "floor_track",
  "wall_top", "wall_face", "edge_grass", "water_glint", "door", "blood",
  "prop_cabinet", "prop_cabinet_empty", "prop_trash", "prop_washer", "prop_fuse", "prop_breaker", "prop_table",
  "prop_elevator", "prop_stairs", "prop_gate", "prop_timebomb", "prop_remotebomb",
  "mark_search", "mark_empty", "fx_scorch", "fx_burn", "fx_smoke",
] as const;

/** tools/build_people.py 가 만든 사람 시트. 칸 40x56, 한 사람 = 4방향 줄 x 4칸(서기·걷기·서기·걷기), 시체는 사람 번호 = 칸 번호 */
export const CHAR_SHEETS = ["people_base", "people_cloth"] as const;

/** 사람 하나·방향 하나의 칸 번호 (시트 한 줄에 PEOPLE_PER_ROW 명, 사람마다 4줄 x 4칸 덩어리) */
export function lookFrame(index: number, dir: Dir, col = 0): number {
  const perLine = PEOPLE_PER_ROW * PEOPLE_COLS;
  const row = Math.floor(index / PEOPLE_PER_ROW) * 4 + DIRS.indexOf(dir);
  return row * perLine + (index % PEOPLE_PER_ROW) * PEOPLE_COLS + col;
}
export const DIRS = ["down", "left", "right", "up"] as const;
export type Dir = (typeof DIRS)[number];

/** tools/gen_house.py 가 그린 집 안 가구 (assets/house/). 앞모습이라 회전하지 않고 세워 그린다. */
export const HOUSE_FURNITURE = new Set([
  "bed", "sofa", "bookshelf", "tv", "wardrobe", "dresser", "nightstand", "table", "plant", "rug",
  "toilet", "basin", "fridge", "counter", "stove", "washer", "cabinet", "chair",
]);
/** tools/gen_pixelcore_tiles.mjs 가 만든 그림 (assets/pc/). 같은 이름의 예전 그림을 대신한다. */
const PC_TILES = new Set([
  "floor_wood", "floor_wood_dark", "floor_carpet_red", "floor_carpet_blue", "floor_tile", "floor_tile_mint", "floor_concrete",
  "floor_hall", "floor_carpet_green", "floor_carpet_purple", "floor_lobby", "floor_linoleum", "floor_grass", "floor_sand",
  "floor_asphalt", "floor_track", "floor_cobble", "floor_deck", "floor_water",
  "wall_top", "wall_face", "edge_grass", "water_glint",
]);
const PC_FURNITURE = new Set(["tree", "fountain"]);
/** 벽 옆에 놓일 때 쓰는 옆모습이 있는 가구. 그림은 오른쪽 벽(90°) 기준이고 왼쪽 벽(270°)이면 뒤집는다 */
export const HOUSE_SIDE = new Set(["sofa", "cabinet"]);

/** tools/gen_explosion.py 가 만든 폭발 시트. origin 은 폭심(바닥에 닿는 점) */
export const BOOM = { w: 210, h: 182, frames: 22, fps: 15, originX: 106 / 210, originY: 116 / 182 } as const;

export function preloadAssets(load: Phaser.Loader.LoaderPlugin): void {
  for (const key of TEXTURES) load.image(key, `assets/${PC_TILES.has(key) ? "pc/" : ""}${key}.png`);
  for (const kind of HOUSE_FURNITURE) load.image(`house_${kind}`, `assets/house/${kind}.png`);
  for (const kind of HOUSE_SIDE) load.image(`house_${kind}_side`, `assets/house/${kind}_side.png`);
  load.image("house_elevator", "assets/house/elevator.png");
  // tools/gen_furniture.py 가 만든 가구 그림 (furn_<종류>.png)
  for (const kind of Object.keys(FURNITURE_KINDS)) load.image(`furn_${kind}`, PC_FURNITURE.has(kind) ? `assets/pc/${kind}.png` : `assets/furn_${kind}.png`);
  load.spritesheet("fx_fire", "assets/fx_fire.png", { frameWidth: 20, frameHeight: 28 });
  load.spritesheet("fx_boom", "assets/fx_boom.png", { frameWidth: BOOM.w, frameHeight: BOOM.h });
  for (const sheet of CHAR_SHEETS) load.spritesheet(sheet, `assets/${sheet}.png`, { frameWidth: PEOPLE_FW, frameHeight: PEOPLE_FH });
  // 시체: 사람마다 눕힌 모습 1칸 (+ 물들일 옷)
  for (const sheet of ["people_corpse", "people_corpse_cloth"]) {
    load.spritesheet(sheet, `assets/${sheet}.png`, { frameWidth: CORPSE_FW, frameHeight: CORPSE_FH });
  }
}

/** 방향별 걷기 애니메이션 (칸: 서기 0, 걷기 1, 서기 2, 걷기 3) */
export function createAnimations(anims: Phaser.Animations.AnimationManager): void {
  for (const dir of DIRS) {
    for (const sheet of CHAR_SHEETS) {
      for (let look = 0; look < LOOKS.length; look += 1) {
        const key = `${sheet}-${look}-${dir}`;
        if (anims.exists(key)) continue;
        anims.create({
          key,
          frames: [1, 2, 3, 0].map((f) => ({ key: sheet, frame: lookFrame(look, dir, f) })),
          frameRate: 7,
          repeat: -1,
        });
      }
    }
  }
}

/** 불길 깜빡임(반복)과 폭발(한 번) 애니메이션 */
export function createFireAnimation(anims: Phaser.Animations.AnimationManager): void {
  if (anims.exists("fx-fire")) return;
  anims.create({ key: "fx-fire", frames: [0, 1, 2, 1].map((frame) => ({ key: "fx_fire", frame })), frameRate: 10, repeat: -1 });
  anims.create({ key: "fx-boom", frames: anims.generateFrameNumbers("fx_boom", { start: 0, end: BOOM.frames - 1 }), frameRate: BOOM.fps });
}

export function idleFrame(dir: Dir, look = 0): number {
  return lookFrame(look, dir, 0);
}

const CORRIDOR: Partial<Record<FloorId, string>> = {
  OUTDOOR: "floor_grass",
  FLOOR_1: "floor_lobby",
  FLOOR_2: "floor_hall",
  FLOOR_3: "floor_hall",
  FLOOR_4: "floor_hall",
  ROOFTOP: "floor_concrete",
};

/** 복도(층 바탕) 바닥. 향수·사죄 층은 zone.floorTexture 를 쓴다. */
export function corridorTexture(floor: FloorId): string {
  return CORRIDOR[floor] ?? ZONES[floor].floorTexture ?? "floor_hall";
}

const CARPETS = ["floor_wood", "floor_carpet_blue", "floor_wood_dark", "floor_carpet_red", "floor_carpet_green"];

export function roomTexture(room: Room): string {
  const n = room.name;
  if (n.includes("모래사장")) return "floor_sand";
  if (n.includes("선착장") || n.includes("라운지")) return "floor_deck";
  if (n.includes("운동장")) return "floor_track";
  if (n.includes("숲")) return "floor_grass";
  if (n.includes("앞마당")) return "floor_cobble";
  if (n.includes("현관") || n.includes("홀") || n.includes("휴게")) return "floor_lobby";
  if (n.includes("객실")) return "floor_carpet_blue";
  if (n.includes("연회장") || n.includes("강당") || n.includes("음악실")) return "floor_carpet_red";
  if (n.includes("도서실") || n.includes("교장실")) return "floor_wood_dark";
  if (n.includes("양호실") || n.includes("생물실") || n.includes("물상실") || n.includes("가사실") || n.includes("매점")) return "floor_tile";
  if (n.includes("설비실") || n.includes("화물칸")) return "floor_concrete";
  if (n.includes("주차장")) return "floor_asphalt";
  if (n.includes("광장")) return "floor_cobble";
  if (n.includes("화장실") || n.includes("세탁실")) return "floor_tile_mint";
  if (n.includes("식당") || n.includes("의무실")) return "floor_tile";
  if (n.includes("창고") || n.includes("배전반") || n.includes("경비실")) return "floor_concrete";
  if (n.includes("커피숍") || n.includes("자료실")) return "floor_wood_dark";
  if (n.includes("관리실")) return "floor_carpet_purple";
  // 그 밖의 교실·사무실. 위에서 용도별로 고른 뒤에 본다 (화장실·세탁실도 '실'로 끝난다)
  if (/^\d-\d$/.test(n) || n.endsWith("실") || n.includes("동아리방")) return "floor_linoleum";
  const num = Number.parseInt(n, 10);
  return Number.isFinite(num) ? CARPETS[num % CARPETS.length] : "floor_wood";
}

/** 도트 그림(캐릭터·시체·가구)은 확대해도 흐려지지 않게 가장 가까운 픽셀로 그린다 */
export function applyPixelFilters(textures: Phaser.Textures.TextureManager): void {
  const keys: string[] = [...CHAR_SHEETS, "people_corpse", "people_corpse_cloth", "house_elevator", "fx_boom"];
  for (const kind of HOUSE_FURNITURE) keys.push(`house_${kind}`);
  for (const kind of HOUSE_SIDE) keys.push(`house_${kind}_side`);
  keys.push(...PC_TILES, ...[...PC_FURNITURE].map((kind) => `furn_${kind}`));
  for (const key of keys) if (textures.exists(key)) textures.get(key).setFilter(1 /* Phaser.Textures.FilterMode.NEAREST */);
}
