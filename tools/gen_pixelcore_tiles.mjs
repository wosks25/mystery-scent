// 바닥·벽·야외 소품 그림 생성기 (pixelcore 스킬의 재료·무늬·법선 계산을 사용)
//
//   node tools/gen_pixelcore_tiles.mjs <pixelcore 스킬 폴더>
//
// 결과: client/public/assets/pc/*.png  게임은 이 PNG 만 쓰고 pixelcore 는 싣지 않는다.
// 같은 입력이면 항상 같은 그림이 나온다 (시드 고정). 색을 바꾸려면 아래 TILES 의 ramp 를 고친다.
// 바닥은 핏자국·흙·물 발자국이 잘 보여야 하므로 채도와 명암 차이를 낮게 유지한다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const skill = process.argv[2];
if (!skill) throw new Error("사용법: node tools/gen_pixelcore_tiles.mjs <pixelcore 스킬 폴더>");
const from = (p) => import(pathToFileURL(path.join(skill, p)).href);
const { setFrame } = await from("assets/engine/core/scale.js");
const { PixelBuf } = await from("assets/engine/gfx/pixelbuf.js");
const { rampFrom } = await from("assets/engine/gfx/palette.js");
const { shapeRect, shapeBlob } = await from("assets/engine/paint/form-shape.js");
const { formFlat, formRelief } = await from("assets/engine/paint/form-frame.js");
const { patternOf } = await from("assets/engine/paint/form-material.js");
const { paintSurface } = await from("assets/engine/paint/form-surface.js");
const { encodePNG } = await from("scripts/lib/png.mjs");

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../client/public/assets/pc");
fs.mkdirSync(OUT, { recursive: true });
setFrame(256, 256);

const hash = (x, y, s = 0) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mod = (a, n) => ((a % n) + n) % n;

/** 재료를 칠한 뒤 왼쪽 위에서 오는 빛으로 재료 자신의 색 단계를 한 칸씩 옮긴다 (다른 색이 섞이지 않는다) */
function bake(w, h, surfaces, ramp, { relief = 1 } = {}) {
  const pb = new PixelBuf(w, h);
  for (const s of surfaces) paintSurface(pb, s.shape ?? shapeRect(0, 0, w, h), s.form ?? formFlat(), { ramp, ...s.mat }, { z: 0.5 });
  const px = new Uint8Array(w * h * 4);
  const z = (x, y) => pb.aux[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4];
  const keys = [...ramp];
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = (y * w + x) * 4;
    if (pb.aux[i] === 0) continue;
    const c = (pb.albedo[i] << 16) | (pb.albedo[i + 1] << 8) | pb.albedo[i + 2];
    let step = keys.indexOf(c);
    const nx = (pb.aux[i + 2] - 128) / 127;
    const ny = (pb.aux[i + 3] - 128) / 127;
    const lit = -(nx * 0.5 + ny * 0.85) * 2.4;
    // 가까운(튀어나온) 곳이 위·왼쪽을 막으면 어둡고, 자기가 튀어나온 모서리면 밝다
    const lip = Math.sign(z(x - 1, y - 1) - z(x, y)) * relief;
    if (step >= 0) {
      step = Math.max(0, Math.min(keys.length - 1, step + Math.round(lit) + lip));
      px.set([keys[step] >> 16, (keys[step] >> 8) & 255, keys[step] & 255, 255], i);
    } else px.set([pb.albedo[i], pb.albedo[i + 1], pb.albedo[i + 2], 255], i);
  }
  return { w, h, px };
}

const save = (name, img) => fs.writeFileSync(path.join(OUT, `${name}.png`), encodePNG({ width: img.w, height: img.h, data: img.px }));

/** 카펫 문양: 마름모 격자 + 가운데 꽃. 크기가 타일의 약수라 이음매가 없다 */
const damask = (cell, strong = 1) => (F) => {
  const u = Math.floor(F.u);
  const v = Math.floor(F.v);
  const row = Math.floor(v / cell);
  const x = Math.abs(mod(u, cell) - cell / 2 + 0.5);
  const y = Math.abs(mod(v, cell) - cell / 2 + 0.5);
  const d = x + y;
  if (Math.abs(d - cell / 2) < 1) return -strong;
  if (x < 1.6 && y < 6.6) return strong;
  if (y < 1.6 && x < 5) return strong;
  if (d > 6 && d < 8.6 && x > 2 && y > 2) return strong;
  // 짜임: 두 줄마다 한 단계
  return mod(u + row, 4) === 0 && mod(v, 4) < 2 ? -1 : 0;
};
const T = 256;
/** 타일 크기로 반복되는 부드러운 잡음 0..1 (cell 은 T 의 약수) */
function noise(u, v, cell, seed) {
  const n = T / cell;
  const x = mod(u, T) / cell;
  const y = mod(v, T) / cell;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const s = (t) => t * t * (3 - 2 * t);
  const at = (a, b) => hash(a % n, b % n, seed);
  const fx = s(x - ix);
  const fy = s(y - iy);
  return (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy;
}
/** 얼룩 경계를 2px 점으로 흩뜨려 등고선처럼 보이지 않게 한다 */
const fray = (F, seed) => (hash(mod(Math.floor(F.u / 2), T / 2), mod(Math.floor(F.v / 2), T / 2), seed) - 0.5) * 0.16;
const px2 = (F) => [Math.floor(F.u / 2), Math.floor(F.v / 2)];

/** 잔디: 넓은 얼룩 위에 V 자 풀포기 */
const grass = (F) => {
  const u = Math.floor(F.u);
  const v = Math.floor(F.v);
  const patch = noise(u, v, 64, 1) * 0.7 + noise(u, v, 16, 2) * 0.3 + fray(F, 3);
  let step = patch > 0.62 ? 1 : patch < 0.36 ? -1 : 0;
  const c = 8;
  const cx = Math.floor(mod(u, T) / c);
  const cy = Math.floor(mod(v, T) / c);
  if (hash(cx, cy, 5) < 0.55) {
    const x = mod(u, c) - 2 - Math.floor(hash(cx, cy, 6) * 3);
    const y = mod(v, c) - Math.floor(hash(cx, cy, 7) * 3);
    if (y >= 0 && y < 4) {
      if (x === 0 || (x === 2 && y > 0) || (x === -1 && y < 2)) step += y < 2 ? 2 : 1;
      else if (y === 3 && x > -2 && x < 4) step -= 1;
    }
  }
  return step;
};

/** 자갈: 반복되는 보로노이 돌. 줄눈은 들어가고 위쪽 모서리는 빛을 받는다 */
const stones = (cell) => (F) => {
  const n = T / cell;
  const u = mod(F.u, T);
  const v = mod(F.v, T);
  let d1 = 1e9;
  let d2 = 1e9;
  let id = 0;
  let off = 0;
  for (let j = -1; j <= 1; j += 1) for (let i = -1; i <= 1; i += 1) {
    const gx = Math.floor(u / cell) + i;
    const gy = Math.floor(v / cell) + j;
    const a = mod(gx, n);
    const b = mod(gy, n);
    const x = (gx + 0.5 + (hash(a, b, 11) - 0.5) * 0.6) * cell;
    const y = (gy + 0.5 + (hash(a, b, 12) - 0.5) * 0.6) * cell;
    const d = Math.hypot(u - x, (v - y) * 1.15);
    if (d < d1) { d2 = d1; d1 = d; id = hash(a, b, 13); off = v - y + (u - x) * 0.6; } else if (d < d2) d2 = d;
  }
  const gap = d2 - d1;
  if (gap < 2) return -3;
  const tone = id > 0.75 ? 1 : id < 0.25 ? -1 : 0;
  if (gap < 5) return tone + (off < 0 ? 1 : -1);
  return tone;
};

/** 바람 자국·물결: 휘어진 줄무늬 (줄 간격은 T 의 약수) */
const ripples = (period, bend, sharp, seed) => (F) => {
  const u = F.u;
  const v = F.v;
  const w = (k) => (Math.PI * 2 * k) / T;
  const warp = bend * (Math.sin(u * w(1) + seed) + 0.6 * Math.sin(u * w(2) - v * w(1) + seed * 2) + 0.4 * Math.sin(u * w(5) + v * w(2)));
  const t = mod(v + warp, period) / period;
  const strength = noise(u, v, 32, seed) + fray(F, seed);
  if (strength < 0.32) return 0;
  return t < sharp ? 1 : t > 1 - sharp ? -1 : 0;
};

/** 널빤지: 세로로 긴 널, 널마다 이음 위치·색·나뭇결이 다르다 */
const planks = (F) => {
  const b = 16;
  const u = Math.floor(mod(F.u, T));
  const v = Math.floor(mod(F.v, T));
  const col = Math.floor(u / b);
  const joint = Math.floor(hash(col, 0, 41) * T);
  const along = mod(v - joint, T);
  const board = along < T / 2 ? 0 : 1;
  const x = u % b;
  if (x === 0 || along % (T / 2) === 0) return -3;
  let step = Math.round((hash(col, board, 42) - 0.5) * 2.6);
  if (x === 1) step += 1;
  if ((along % (T / 2) === 3 || along % (T / 2) === T / 2 - 3) && (x === 4 || x === 12)) return -3;
  const vein = noise(u * 4 + col * 64, v, 32, 43 + col);
  return step - (vein > 0.7 && x % 3 === 1 ? 1 : 0);
};

/** 아스팔트·흙 운동장: 옅은 얼룩 + 2px 알갱이 */
const grit = (amount, seed, patches = true) => (F) => {
  const [a, b] = px2(F);
  const patch = noise(F.u, F.v, 64, seed) + fray(F, seed + 1);
  const h = hash(mod(a, T / 2), mod(b, T / 2), seed);
  return (!patches ? 0 : patch > 0.68 ? 1 : patch < 0.3 ? -1 : 0) + (h < amount ? -1 : h > 1 - amount ? 1 : 0);
};

/** 마루: 가로로 놓인 널. 줄마다 이음 위치가 어긋난다 */
const floorboards = (F) => {
  const b = 16;
  const u = Math.floor(mod(F.u, T));
  const v = Math.floor(mod(F.v, T));
  const row = Math.floor(v / b);
  const along = mod(u - Math.floor(hash(row, 1, 61) * 8) * 16, T);
  const board = Math.floor(along / 128);
  const y = v % b;
  if (y === 0 || along % 128 === 0) return -2;
  let step = Math.round((hash(row, board, 62) - 0.5) * 2.2);
  if (y === 1) step += 1;
  const vein = noise(u, v * 4 + row * 64, 32, 63 + row);
  return step - (vein > 0.72 && y % 3 === 1 ? 1 : 0);
};

/** 짙은 마루: 네모 틀 안에 널을 엇갈려 끼운 쪽마루 */
const parquet = (F) => {
  const c = 64;
  const u = Math.floor(mod(F.u, T));
  const v = Math.floor(mod(F.v, T));
  const x = u % c;
  const y = v % c;
  const i = Math.floor(u / c);
  const j = Math.floor(v / c);
  if (x === 0 || y === 0) return -2;
  if (x < 7 || y < 7) return (x === 1 || y === 1 ? 1 : 0) + (x === 6 || y === 6 ? -2 : 0);
  // 틀 안: 대각선 널
  const flip = (i + j) % 2 ? x + y : x - y + c;
  if (flip % 12 === 0) return -2;
  return Math.round((hash(Math.floor(flip / 12), i * 4 + j, 71) - 0.5) * 2) + (flip % 12 === 1 ? 1 : 0);
};

/** 파란 카펫: 작은 별 모양이 엇갈려 놓인다 */
const stars = (F) => {
  const u = Math.floor(F.u);
  const v = Math.floor(F.v);
  const row = Math.floor(mod(v, T) / 16);
  const x = Math.abs(mod(u + (row % 2) * 16, 32) - 16);
  const y = Math.abs(mod(v, 16) - 8);
  if (x + y < 2) return 2;
  if ((x === 0 && y < 5) || (y === 0 && x < 5)) return 1;
  if (x + y === 6) return -1;
  return mod(u + v, 4) === 0 && mod(v, 4) < 2 ? -1 : 0;
};

/** 욕실 바닥: 8px 어긋난 작은 타일 */
const mosaic = (F) => {
  const u = Math.floor(mod(F.u, T));
  const v = Math.floor(mod(F.v, T));
  const row = Math.floor(v / 16);
  const x = (u + (row % 2) * 8) % T;
  if (v % 16 < 2 || x % 16 < 2) return -2;
  const tone = hash(Math.floor(x / 16), row, 81);
  return (tone > 0.86 ? -1 : tone < 0.14 ? 1 : 0) + (v % 16 === 2 ? 1 : 0);
};

const TILES = {
  floor_wood: { ramp: [0x261d1b, 0x54423a, 0x77604f], steps: 9, mat: { body: 4, pattern: floorboards } },
  floor_wood_dark: { ramp: [0x1d1413, 0x4a322a, 0x6f4e3c], steps: 9, mat: { body: 4, pattern: parquet } },
  floor_carpet_red: { ramp: [0x240c14, 0x5e2230, 0x8c4a48], steps: 7, mat: { body: 3, pattern: damask(64) } },
  floor_carpet_blue: { ramp: [0x101626, 0x2a3a58, 0x586f90], steps: 7, mat: { body: 3, pattern: stars } },
  floor_tile: { ramp: [0x6c675f, 0xaea799, 0xd0c9ba], steps: 9, mat: { body: 5, pattern: patternOf("panels", { cell: [32, 32], bevel: 1, seed: 15 }), vary: 0.5 } },
  floor_tile_mint: { ramp: [0x4c6660, 0x88a89c, 0xb4cdc0], steps: 9, mat: { body: 5, pattern: mosaic } },
  floor_concrete: { ramp: [0x26292e, 0x565a5f, 0x7e8284], steps: 9, mat: { body: 4, pattern: grit(0.07, 24), wear: { amount: 0.03, step: -1, run: 7, cluster: 40 } } },
  floor_hall: { ramp: [0x1c0d14, 0x4a1f2b, 0x7a3f42], steps: 7, mat: { body: 3, pattern: damask(32) } },
  floor_carpet_green: { ramp: [0x101d1a, 0x27443a, 0x547460], steps: 7, mat: { body: 3, pattern: damask(32) } },
  floor_carpet_purple: { ramp: [0x191424, 0x3b3050, 0x6c5a80], steps: 7, mat: { body: 3, pattern: damask(32) } },
  floor_lobby: { ramp: [0x4a423c, 0x968b7d, 0xc6bba8], steps: 8, mat: { body: 4, pattern: patternOf("panels", { cell: [64, 64], bevel: 1, seed: 5 }), vary: 0.4, wear: { amount: 0.08, step: -1, run: 5, cluster: 40 } } },
  floor_linoleum: { ramp: [0x59655a, 0x99a694, 0xc2ccb8], steps: 9, mat: { body: 5, pattern: patternOf("panels", { cell: [64, 64], seed: 9 }), vary: 0.1, wear: { amount: 0.08, step: 1, run: 9, cluster: 48 } } },
  floor_grass: { ramp: [0x12201a, 0x2a4a2c, 0x5c7f42], steps: 9, mat: { body: 4, pattern: grass } },
  floor_sand: { ramp: [0x6e5a3e, 0xb39a6c, 0xdcc794], steps: 10, mat: { body: 5, pattern: ripples(16, 7, 0.22, 4), wear: { amount: 0.04, step: -1, run: 3, cluster: 30 } } },
  floor_asphalt: { ramp: [0x15171b, 0x2f3237, 0x4b4e53], steps: 9, mat: { body: 4, pattern: grit(0.12, 6) } },
  floor_track: { ramp: [0x4a261c, 0x7e4430, 0xa4654a], steps: 11, mat: { body: 5, pattern: grit(0.13, 12, false) } },
  floor_cobble: { ramp: [0x24241f, 0x5d5a54, 0x8d887c], steps: 9, mat: { body: 5, pattern: stones(16) } },
  floor_deck: { ramp: [0x2c1d14, 0x6a4a30, 0x997449], steps: 9, mat: { body: 5, pattern: planks } },
  floor_water: { ramp: [0x0c1c30, 0x1c4668, 0x4d86a0], steps: 10, mat: { body: 4, pattern: ripples(16, 9, 0.2, 9) } },
  wall_top: { ramp: [0x1e222b, 0x3c4350, 0x646c7a], steps: 9, mat: { body: 4, pattern: patternOf("panels", { cell: [64, 64], seed: 3 }), vary: 0.1, wear: { amount: 0.08, step: 1, run: 4, cluster: 26 } } },
};
for (const [name, t] of Object.entries(TILES)) {
  t.ramp = rampFrom(t.ramp, t.steps);
  save(name, bake(T, T, [{ mat: t.mat }], t.ramp));
}

// 벽 앞면: 위에서 비스듬히 본 벽돌 면 (폭 128, 높이 12). 맨 윗줄은 밝은 모서리, 맨 아랫줄은 바닥과 닿는 어두운 줄
{
  const ramp = rampFrom([0x0d0f15, 0x272c38, 0x495062], 8);
  const img = bake(128, 12, [{ mat: { ramp, body: 4, pattern: patternOf("courses", { cell: [16, 6], bond: "running", jitter: 0, seed: 4 }), vary: 0.5 } }], ramp);
  const line = (y, c) => { for (let x = 0; x < 128; x += 1) img.px.set([c >> 16, (c >> 8) & 255, c & 255, 255], (y * 128 + x) * 4); };
  line(0, 0x8a92a2);
  line(11, ramp[0]);
  save("wall_face", img);
}

// 풀 가장자리: 잔디가 모래·돌바닥 위로 삐져나온 술 (폭 256, 높이 10, 아래로 갈수록 듬성듬성)
{
  const ramp = [...TILES.floor_grass.ramp];
  const w = 256;
  const h = 10;
  const px = new Uint8Array(w * h * 4);
  for (let x = 0; x < w; x += 2) {
    const len = 2 + Math.floor(hash(x >> 1, 0, 21) * 4 + 3.5 * (0.5 + 0.5 * Math.sin((x / w) * Math.PI * 2 * 7)));
    for (let y = 0; y < Math.min(h, len); y += 1) {
      const c = ramp[Math.max(0, Math.min(ramp.length - 1, 3 + (y === len - 1 ? -1 : 0) + (hash(x >> 1, 1, 22) > 0.7 ? 1 : 0)))];
      for (const dx of y === len - 1 ? [0] : [0, 1]) px.set([c >> 16, (c >> 8) & 255, c & 255, 255], (y * w + x + dx) * 4);
    }
  }
  save("edge_grass", { w, h, px });
}

// 물결 반짝임: 투명 바탕에 짧은 빛줄기 (물 위에 겹쳐 천천히 흘린다)
{
  const px = new Uint8Array(T * T * 4);
  for (let i = 0; i < 90; i += 1) {
    const x0 = Math.floor(hash(i, 1, 31) * T);
    const y0 = Math.floor(hash(i, 2, 31) * T);
    const len = 4 + Math.floor(hash(i, 3, 31) * 9);
    for (let k = 0; k < len; k += 1) {
      const y = y0 + (k < 2 || k > len - 3 ? 1 : 0);
      px.set([0x8f, 0xc0, 0xcc, hash(i, 4, 31) > 0.6 ? 150 : 80], (mod(y, T) * T + mod(x0 + k, T)) * 4);
    }
  }
  save("water_glint", { w: T, h: T, px });
}

// 나무 덤불: 잎 덩어리 하나하나가 입체인 둥근 관목 (기존 furn_tree 와 같은 크기)
{
  const size = Number(process.env.TREE_SIZE ?? 64);
  const ramp = rampFrom([0x0e1b14, 0x2c5230, 0x83a552], 9);
  const c = size / 2;
  const surfaces = [];
  const lump = (x, y, r, body, seed) => {
    const shape = shapeBlob(x, y, r, r * 0.92, { seed });
    surfaces.push({ shape, form: formRelief({ shape, round: r * 0.8, bulge: 1, seed }), mat: { body, pattern: patternOf("clumps", { cell: 5, gap: 0.08, seed }), vary: 0.5 } });
  };
  lump(c, c, c - 3, 2, 1);
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    lump(c + Math.cos(a) * c * 0.52, c + Math.sin(a) * c * 0.5, c * 0.36, 3 + (Math.sin(a) < 0 ? 1 : 0), i + 2);
  }
  lump(c - 2, c - 4, c * 0.4, 5, 20);
  save("tree", bake(size, size, surfaces, ramp));
}
// 분수대: 돌을 두른 둥근 못. 안쪽 물은 가운데에서 퍼지는 동심원 물결
{
  const size = 200;
  const c = size / 2;
  const stone = rampFrom([0x24241f, 0x6a675f, 0xa6a192], 9);
  const water = rampFrom([0x0c1c30, 0x1f5478, 0x7db7c6], 9);
  const px = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const dx = x - c + 0.5;
    const dy = y - c + 0.5;
    const r = Math.hypot(dx, dy);
    if (r > c - 1) continue;
    const a = Math.atan2(dy, dx) / (Math.PI * 2) + 0.5;
    const up = -(dx * 0.5 + dy * 0.85) / Math.max(1, r); // 왼쪽 위를 향하면 +
    let col;
    const ring = (inner, outer, count, seed) => {
      const k = Math.floor(a * count);
      const edge = (a * count - k) * ((Math.PI * 2 * r) / count);
      if (edge < 1.5 || r > outer - 1 || r < inner + 1) return stone[1];
      const bevel = r > outer - 4 ? Math.round(up * 2.4) : r < inner + 4 ? Math.round(-up * 2.4) : 0;
      return stone[Math.max(0, Math.min(8, 5 + Math.round((hash(k, 0, seed) - 0.5) * 2.2) + bevel))];
    };
    if (r > c - 15) col = ring(c - 15, c - 1, 30, 51);
    else if (r < 17 && r > 7) col = ring(7, 17, 9, 52);
    else if (r <= 7) col = water[r < 3 ? 8 : 6];
    else {
      const wob = Math.sin(a * Math.PI * 2 * 5) * 1.6;
      const t = mod(r + wob, 13);
      const shade = r > c - 20 && up > 0.1 ? -1 : 0; // 위쪽 테두리가 드리운 그늘
      col = water[4 + shade + (t < 2 ? 1 : t > 11 ? -1 : 0) + (r < 24 ? 1 : 0)];
    }
    px.set([col >> 16, (col >> 8) & 255, col & 255, 255], (y * size + x) * 4);
  }
  save("fountain", { w: size, h: size, px });
}
console.log("저장:", fs.readdirSync(OUT).join(", "));
