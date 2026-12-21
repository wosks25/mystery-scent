import { LANDMARKS, WORLD_H, WORLD_W, ZONES, type FloorId } from "@mystery/shared";
import type Phaser from "phaser";
import { corridorTexture, roomTexture } from "./assets";

const FONT = "Malgun Gothic, sans-serif";

const LANDMARK_TEXTURE = {
  deduction: "prop_table",
  laundry: "prop_washer",
  fuse: "prop_fuse",
  breaker: "prop_breaker",
  sink: "prop_washer",
} as const;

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
    nodes.push(
      scene.add.text(room.x + 26, room.y + 26, room.name, {
        fontFamily: FONT,
        fontSize: "18px",
        color: "#f1f5f9",
        stroke: "#0f172a",
        strokeThickness: 4,
      }).setDepth(1.5).setAlpha(0.85),
    );
  }

  const edge = scene.add.graphics().setDepth(1.1);
  for (const wall of zone.walls) {
    nodes.push(scene.add.tileSprite(wall.x, wall.y, wall.w, wall.h, "wall").setOrigin(0, 0).setDepth(1));
    edge.lineStyle(2, 0x94a3b8, 0.35);
    edge.lineBetween(wall.x, wall.y, wall.x + wall.w, wall.y);
    edge.lineStyle(2, 0x020617, 0.6);
    edge.lineBetween(wall.x, wall.y + wall.h, wall.x + wall.w, wall.y + wall.h);
  }
  nodes.push(edge);

  for (const portal of zone.portals) {
    const key = portal.kind === "elevator" ? "prop_elevator" : portal.kind === "gate" ? "prop_gate" : "prop_stairs";
    nodes.push(scene.add.image(portal.x, portal.y, key).setScale(1.2).setDepth(2));
    nodes.push(label(scene, portal.x, portal.y - 32, portal.label, "#fde68a"));
  }
  for (const mark of LANDMARKS.filter((item) => item.floor === floor)) {
    nodes.push(scene.add.image(mark.x, mark.y, LANDMARK_TEXTURE[mark.kind]).setScale(1.3).setDepth(2));
    nodes.push(label(scene, mark.x, mark.y - 32, mark.label, "#fbcfe8"));
  }
  return nodes;
}

export function label(scene: Phaser.Scene, x: number, y: number, text: string, color = "#e2e8f0", size = 14): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color,
    stroke: "#020617",
    strokeThickness: 4,
    align: "center",
  }).setOrigin(0.5, 1).setDepth(2.5);
}
