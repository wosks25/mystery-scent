import { FURNITURE, WORLD_H, WORLD_W, ZONES, type FloorId } from "@mystery/shared";
import Phaser from "phaser";

/**
 * 2단계 접지 음영: 벽 아랫면과 가구 바닥면에 얇은 반투명 그림자를 깐다.
 * 층마다 RenderTexture 한 장에 미리 그려 두므로 그리기 호출은 한 번이다.
 * 메모리를 아끼려고 절반 해상도로 그린 뒤 2배로 늘린다 (그림자라 흐릿해도 괜찮다).
 * depth 0.58: 바닥·러그·그을림(0~0.55) 위, 벽(1)·가구(1.6) 아래.
 */
const RES = 0.5;
const DEPTH = 0.58;

export function buildGroundShadows(scene: Phaser.Scene, floor: FloorId): Phaser.GameObjects.RenderTexture | null {
  if (scene.renderer.type !== Phaser.WEBGL) return null;
  const zone = ZONES[floor];
  if (!zone) return null;
  const g = scene.make.graphics({}, false);

  // 벽: 아래쪽(빛이 위에서 내려온다고 보고)으로 짙은 띠 + 오른쪽으로 얇은 띠
  for (const wall of zone.walls) {
    softRect(g, wall.x, wall.y + wall.h, wall.w, 12, 0.22);
    softRect(g, wall.x + wall.w, wall.y + 3, 5, wall.h, 0.12);
  }

  // 가구: 서 있는 가구는 아래 가장자리에 납작한 타원, 눕힌 가구(침대·탁자)는 사각형을 조금 밀어 깐다
  for (const item of FURNITURE) {
    if (item.floor !== floor || item.kind === "rug") continue;
    const { rect } = item;
    if (item.kind === "bed" || item.kind === "table") {
      softRect(g, rect.x + 4, rect.y + 6, rect.w, rect.h, 0.16);
      continue;
    }
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h - 1;
    const w = rect.w * 1.08 + 6;
    const h = Math.min(16, Math.max(7, rect.h * 0.4));
    softEllipse(g, cx, cy, w, h, 0.3);
  }

  const rt = scene.add.renderTexture(0, 0, WORLD_W * RES, WORLD_H * RES)
    .setOrigin(0, 0)
    .setScale(1 / RES)
    .setDepth(DEPTH);
  g.setScale(RES);
  rt.draw(g);
  rt.render();
  g.destroy();
  return rt;
}

/** 가장자리로 갈수록 옅어지도록 세 겹으로 칠한다 */
function softRect(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, alpha: number): void {
  for (const [grow, a] of [[4, 0.35], [2, 0.6], [0, 1]] as const) {
    g.fillStyle(0x000000, alpha * a * 0.5);
    g.fillRect(x - grow, y - grow / 2, w + grow * 2, h + grow);
  }
}

function softEllipse(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, alpha: number): void {
  for (const [grow, a] of [[1.35, 0.35], [1.15, 0.6], [0.9, 1]] as const) {
    g.fillStyle(0x000000, alpha * a * 0.5);
    g.fillEllipse(x, y, w * grow, h * grow);
  }
}
