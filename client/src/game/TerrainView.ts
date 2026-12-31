import type { Wall } from "@mystery/shared";
import type Phaser from "phaser";

/** 벽 앞면(벽돌) 높이. 그림 wall_face.png 의 높이와 같다 */
const FACE_H = 12;
/** 물결 반짝임이 1px 움직이는 간격 */
const GLINT_STEP_MS = 160;

type Node = Phaser.GameObjects.GameObject;

/**
 * 벽: 윗면(판석)과 아래쪽 앞면(벽돌)으로 나눠 두께가 보이게 그린다.
 * 앞면도 충돌 사각형 안쪽에 그리므로 보이는 벽과 실제 벽은 그대로 일치한다.
 */
export function drawWalls(scene: Phaser.Scene, walls: Wall[]): Node[] {
  const nodes: Node[] = [];
  const edge = scene.add.graphics().setDepth(1.12);
  for (const wall of walls) {
    nodes.push(scene.add.tileSprite(wall.x, wall.y, wall.w, wall.h, "wall_top").setOrigin(0, 0).setTilePosition(wall.x % 256, wall.y % 256).setDepth(1));
  }
  for (const wall of walls) {
    const bottom = wall.y + wall.h;
    for (const [from, to] of openSpans(wall, walls)) {
      nodes.push(scene.add.tileSprite(from, bottom - FACE_H, to - from, FACE_H, "wall_face").setOrigin(0, 0).setTilePosition(from % 128, 0).setDepth(1.1));
    }
    // 윗면 위쪽 모서리 빛, 양옆 어두운 선
    edge.fillStyle(0x9aa3b5, 0.35).fillRect(wall.x, wall.y, wall.w, 1);
    edge.fillStyle(0x020617, 0.45);
    if (!touches(walls, wall, wall.x - 1)) edge.fillRect(wall.x, wall.y, 1, wall.h);
    if (!touches(walls, wall, wall.x + wall.w)) edge.fillRect(wall.x + wall.w - 1, wall.y, 1, wall.h);
  }
  nodes.push(edge);
  return nodes;
}

/** 세로선 x 가 다른 벽 안인지 (벽 가운데 높이에서). 붙어 있는 벽 사이에는 선을 긋지 않는다 */
function touches(walls: Wall[], wall: Wall, x: number): boolean {
  const y = wall.y + wall.h / 2;
  return walls.some((o) => o !== wall && x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
}

/** 벽 아랫변 중 바로 아래에 다른 벽이 없는 구간 */
function openSpans(wall: Wall, walls: Wall[]): Array<[number, number]> {
  const y = wall.y + wall.h;
  let spans: Array<[number, number]> = [[wall.x, wall.x + wall.w]];
  for (const other of walls) {
    if (other === wall || other.y > y || other.y + other.h <= y) continue;
    const left = other.x;
    const right = other.x + other.w;
    spans = spans.flatMap(([a, b]): Array<[number, number]> => {
      if (right <= a || left >= b) return [[a, b]];
      return ([[a, left], [right, b]] as Array<[number, number]>).filter(([s, e]) => e > s);
    });
  }
  return spans;
}

/** 물: 물결 바탕 위로 반짝임이 1px 씩 천천히 흐른다 */
export function drawWater(scene: Phaser.Scene, water: { x: number; y: number; w: number; h: number }): Node[] {
  const base = scene.add.tileSprite(water.x, water.y, water.w, water.h, "floor_water").setOrigin(0, 0).setTilePosition(water.x % 256, water.y % 256).setDepth(0.2);
  const glint = scene.add.tileSprite(water.x, water.y, water.w, water.h, "water_glint").setOrigin(0, 0).setDepth(0.21);
  const timer = scene.time.addEvent({
    delay: GLINT_STEP_MS,
    loop: true,
    callback: () => {
      glint.tilePositionX += 1;
      if (glint.tilePositionX % 3 === 0) glint.tilePositionY += 1;
    },
  });
  glint.once("destroy", () => timer.remove());
  return [base, glint];
}

/** 잔디밭 가운데 놓인 돌바닥·모래·아스팔트 가장자리에 풀이 삐져나온 술을 두른다 */
export function drawGrassEdges(scene: Phaser.Scene, room: { x: number; y: number; w: number; h: number }): Node[] {
  const strip = (x: number, y: number, length: number, angle: number) =>
    scene.add.tileSprite(x, y, length, 10, "edge_grass").setOrigin(0, 0).setAngle(angle).setDepth(0.15);
  return [
    strip(room.x, room.y, room.w, 0),
    strip(room.x + room.w, room.y + room.h, room.w, 180),
    strip(room.x + room.w, room.y, room.h, 90),
    strip(room.x, room.y + room.h, room.h, 270),
  ];
}
