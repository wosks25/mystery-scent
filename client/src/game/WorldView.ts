import { ELEVATOR_SHAFT, FURNITURE, LANDMARKS, WORLD_H, WORLD_W, ZONES, findFurniture, type FloorId } from "@mystery/shared";
import type Phaser from "phaser";
import { labelPx } from "../bridge/uiScalePref";
import { drawGrassEdges, drawWalls, drawWater } from "./TerrainView";
import { HOUSE_FURNITURE, HOUSE_SIDE, corridorTexture, roomTexture } from "./assets";

const FONT = "Malgun Gothic, sans-serif";
/** 벽 없이 잔디 위에 바로 놓이는 바닥 */
const OUTDOOR_FLOORS = new Set(["floor_sand", "floor_cobble", "floor_asphalt", "floor_track", "floor_deck"]);


/**
 * 한 층의 정적 배경(바닥·벽·계단·엘베·시설)을 그린다.
 * 좌표는 서버 충돌 데이터(shared/world.ts)와 같은 사각형을 그대로 써서 보이는 벽과 실제 벽이 일치한다.
 */
export function drawFloorScene(scene: Phaser.Scene, floor: FloorId): Phaser.GameObjects.GameObject[] {
  const nodes: Phaser.GameObjects.GameObject[] = [];
  const zone = ZONES[floor];
  nodes.push(scene.add.tileSprite(0, 0, WORLD_W, WORLD_H, corridorTexture(floor)).setOrigin(0, 0).setDepth(0));

  for (const room of zone.rooms) {
    nodes.push(scene.add.tileSprite(room.x, room.y, room.w, room.h, roomTexture(room)).setOrigin(0, 0).setDepth(0.1));
    // 방 이름: 방 위쪽 벽 위에 얹어 가구에 가리지 않게 한다 (가구·소품보다 위 깊이).
    // 문이 가운데에 있으므로 왼쪽에 둔다. 벽 없는 홀은 맨 위 가장자리에.
    nodes.push(
      scene.add.text(room.x + 30, room.y + (room.open ? 14 : 10), room.name, {
        fontFamily: FONT,
        fontSize: labelPx(16),
        fontStyle: "bold",
        color: "#f8fafc",
        stroke: "#0f172a",
        strokeThickness: 5,
        backgroundColor: "rgba(15,23,42,0.72)",
        padding: { x: 6, y: 1 },
      }).setOrigin(0, 0.5).setDepth(2.4),
    );
  }

  // 바다: 지나갈 수 없지만 시야는 막지 않는다.
  for (const water of zone.water ?? []) nodes.push(...drawWater(scene, water));
  if (corridorTexture(floor) === "floor_grass") {
    for (const room of zone.rooms) if (OUTDOOR_FLOORS.has(roomTexture(room))) nodes.push(...drawGrassEdges(scene, room));
  }

  nodes.push(...drawWalls(scene, zone.walls));

  // 가구: 충돌 사각형과 같은 크기·위치로 그린다. 깔개는 바닥 바로 위, 나머지는 소품 아래.
  for (const item of FURNITURE) {
    if (item.floor !== floor) continue;
    if (HOUSE_FURNITURE.has(item.kind)) {
      nodes.push(...drawHouseFurniture(scene, item));
      continue;
    }
    const image = scene.add.image(item.x, item.y, `furn_${item.kind}`).setAngle(item.rot).setDepth(item.kind === "rug" ? 0.5 : 1.6);
    nodes.push(image);
  }

  for (const portal of zone.portals) {
    if (portal.kind === "elevator") {
      nodes.push(...drawElevator(scene, portal.x));
      continue;
    }
    const key = portal.kind === "gate" ? "prop_gate" : "prop_stairs";
    nodes.push(scene.add.image(portal.x, portal.y, key).setScale(1.3).setDepth(2));
    nodes.push(label(scene, portal.x, portal.y - 34, portal.kind === "gate" ? portal.label : `${portal.label === "왼계" ? "왼쪽" : "오른쪽"} 비상계단`, "#fde68a"));
  }
  for (const mark of LANDMARKS.filter((item) => item.floor === floor)) {
    const furniture = mark.furniture ? findFurniture(mark.furniture) : undefined;
    if (!furniture) nodes.push(scene.add.image(mark.x, mark.y, "prop_table").setScale(1.3).setDepth(2));
    const top = furniture ? Math.min(furniture.rect.y, mark.y) - 6 : mark.y - 32;
    nodes.push(label(scene, furniture?.x ?? mark.x, top, mark.label, "#fbcfe8"));
  }
  return nodes;
}

/** 엘리베이터: 샤프트 벽 아래쪽(복도 쪽 면)에 문 두 짝과 층 표시등 */
/**
 * 집 안 가구: 앞에서 본 그림이라 돌리지 않는다. 차지하는 사각형의 아래 가장자리에 세우고,
 * 키 큰 가구(책장·옷장)는 위로 솟아 벽에 기댄 것처럼 보인다. 그림 너비가 사각형과 같아 늘리거나 줄이지 않는다.
 */
function drawHouseFurniture(scene: Phaser.Scene, item: (typeof FURNITURE)[number]): Phaser.GameObjects.GameObject[] {
  const { rect } = item;
  const sideways = item.rot === 90 || item.rot === 270;
  const key = sideways && HOUSE_SIDE.has(item.kind) ? `house_${item.kind}_side` : `house_${item.kind}`;
  const depth = item.kind === "rug" ? 0.5 : 1.6;
  if (!scene.textures.exists(key)) return [];
  if (item.kind === "rug") {
    return [scene.add.image(item.x, item.y, key).setDisplaySize(rect.w, rect.h).setDepth(depth)];
  }
  const baseY = rect.y + rect.h;
  if (item.kind === "bed" || item.kind === "table") {
    // 눕혀 놓는 가구: 사각형 가운데에 맞춘다
    return [scene.add.image(item.x, item.y, key).setDepth(depth)];
  }
  return [scene.add.image(item.x, baseY, key).setOrigin(0.5, 1).setFlipX(item.rot === 270).setDepth(depth)];
}

function drawElevator(scene: Phaser.Scene, x: number): Phaser.GameObjects.GameObject[] {
  const faceY = ELEVATOR_SHAFT.y + ELEVATOR_SHAFT.h;
  const g = scene.add.graphics().setDepth(1.3);
  g.fillStyle(0x334155, 1).fillRect(x - 46, faceY - 26, 92, 26);
  // 황동 엘리베이터 문을 위에 얹는다
  const doors = scene.add.image(x, faceY, "house_elevator").setOrigin(0.5, 1).setDepth(1.35);
  doors.setScale(Math.min(88 / doors.width, (ELEVATOR_SHAFT.h - 8) / doors.height));
  g.fillStyle(0x94a3b8, 1).fillRect(x - 40, faceY - 22, 39, 22).fillRect(x + 1, faceY - 22, 39, 22);
  g.lineStyle(1, 0x0f172a, 1).strokeRect(x - 40, faceY - 22, 39, 22).strokeRect(x + 1, faceY - 22, 39, 22);
  g.fillStyle(0xfbbf24, 1).fillRect(x - 6, faceY - 34, 12, 6);
  g.fillStyle(0x0f172a, 1).fillRect(x + 50, faceY - 16, 8, 12);
  g.fillStyle(0x22c55e, 1).fillCircle(x + 54, faceY - 10, 2);
  return [g, doors, label(scene, x, faceY - doors.displayHeight - 8, "엘리베이터", "#fde68a")];
}

export function label(scene: Phaser.Scene, x: number, y: number, text: string, color = "#e2e8f0", size = 14): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, {
    fontFamily: FONT,
    fontSize: labelPx(size),
    color,
    stroke: "#020617",
    strokeThickness: 4,
    align: "center",
  }).setOrigin(0.5, 1).setDepth(2.5);
}
