import Phaser from "phaser";
import type { TutorialMessage } from "@mystery/shared";
import { uiScale } from "../bridge/uiScalePref";

const COLOR = 0xfde047;
const MARGIN = 46;
/** 위쪽은 "2층에서 비명" 글자와 겹치지 않게 더 비운다 */
const MARGIN_TOP = 104;

/**
 * 튜토리얼 목표 표시: 목표가 화면 안이면 그 자리에 고리와 화살표를, 밖이면 화면 가장자리에 방향 화살표를 그린다.
 * 어둠(depth 20) 위에 그려 벽 너머에서도 보인다.
 */
export class GuideMarker {
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.Text;
  private target: TutorialMessage["target"] = null;

  constructor(private readonly scene: Phaser.Scene) {
    this.gfx = scene.add.graphics().setScrollFactor(0).setDepth(58);
    this.text = scene.add.text(0, 0, "", {
      fontFamily: "sans-serif",
      fontSize: "14px",
      fontStyle: "bold",
      color: "#fef08a",
      stroke: "#000000",
      strokeThickness: 4,
    }).setScrollFactor(0).setDepth(59).setOrigin(0.5, 0.5).setVisible(false);
  }

  set(target: TutorialMessage["target"]) {
    this.target = target;
  }

  /** 매 프레임: 지금 보이는 층 기준으로 다시 그린다 */
  draw(floor: string) {
    this.gfx.clear();
    this.text.setVisible(false);
    const target = this.target;
    if (!target || target.floor !== floor) return;
    const cam = this.scene.cameras.main;
    const w = cam.width;
    const h = cam.height;
    // scrollFactor 0 이어도 카메라 확대는 적용되므로, 화면 좌표를 거꾸로 풀어 그린다.
    const z = cam.zoom || 1;
    const ux = (x: number) => (x - w / 2) / z + w / 2;
    const uy = (y: number) => (y - h / 2) / z + h / 2;
    const sx = (target.x - cam.worldView.x) * z;
    const sy = (target.y - cam.worldView.y) * z;
    const beat = Math.sin(performance.now() / 220);
    // 왼쪽 위 목표 카드(TutorialGuide) 자리: 표시가 카드에 가리지 않게 피한다
    const wide = window.innerWidth >= 1024;
    const { ui } = uiScale();
    const cardW = (wide ? 350 : 262) * ui;
    const cardH = (wide ? 190 : 176) * ui;
    const covered = (x: number, y: number) => x < cardW && y < cardH;
    this.text.setText(target.label).setScale(ui / z).setVisible(true);

    if (sx > MARGIN && sx < w - MARGIN && sy > MARGIN_TOP && sy < h - MARGIN && !covered(sx, sy - 40)) {
      this.gfx.lineStyle(3 / z, COLOR, 0.95).strokeCircle(ux(sx), uy(sy), (26 + beat * 4) / z);
      const tip = sy - 40 + beat * 5;
      this.gfx.fillStyle(COLOR, 1).fillTriangle(ux(sx), uy(tip), ux(sx - 11), uy(tip - 17), ux(sx + 11), uy(tip - 17));
      this.text.setPosition(ux(sx), uy(tip - 30));
      return;
    }
    const cx = w / 2;
    const cy = h / 2;
    const away = Math.atan2(sy - cy, sx - cx);
    const room = away < 0 ? cy - MARGIN_TOP : cy - MARGIN;
    const reach = Math.min((cx - MARGIN) / Math.abs(Math.cos(away) || 1e-6), room / Math.abs(Math.sin(away) || 1e-6)) + beat * 5;
    let ax = cx + Math.cos(away) * reach;
    let ay = cy + Math.sin(away) * reach;
    if (covered(ax, ay - 24)) {
      // 카드 아래와 오른쪽 가운데 더 가까운 쪽으로 옮긴다
      if (cardW - ax < cardH - ay) ax = cardW + 30;
      else ay = cardH + 30;
    }
    const angle = Math.atan2(sy - ay, sx - ax);
    const point = (turn: number, size: number) => [ux(ax + Math.cos(angle + turn) * size), uy(ay + Math.sin(angle + turn) * size)] as const;
    this.gfx.fillStyle(COLOR, 1).fillTriangle(...point(0, 24), ...point(2.5, 24), ...point(-2.5, 24));
    // 글자가 화면 옆으로 잘리지 않게 안쪽으로 당긴다
    const half = (this.text.width * ui) / 2 + 6;
    const tx = Math.min(w - half, Math.max(half, ax - Math.cos(angle) * 40));
    this.text.setPosition(ux(tx), uy(ay - Math.sin(angle) * 40));
  }
}
