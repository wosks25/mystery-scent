import Phaser from "phaser";
import { FLOOR_LABEL, type FloorId, type SoundMessage } from "@mystery/shared";

const SHOW_MS = 3500;
const LABEL: Record<string, string> = { GUNSHOT: "총성", EXPLOSION: "폭발", SCREAM: "비명" };

interface Ping {
  kind: string;
  floor: FloorId;
  x: number;
  y: number;
  until: number;
}

/**
 * 소리 방향 표시: 총성·폭발·비명이 난 쪽을 화면 가장자리 화살표로 가리킨다.
 * 같은 층이면 방향 화살표, 다른 층이면 위쪽에 "n층에서 총성" 글씨.
 */
export class SoundCompass {
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly texts: Phaser.GameObjects.Text[] = [];
  private pings: Ping[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    this.gfx = scene.add.graphics().setScrollFactor(0).setDepth(60);
  }

  add(message: SoundMessage) {
    if (!LABEL[message.kind] || !message.floor || message.x === undefined || message.y === undefined) return;
    this.pings.push({ kind: message.kind, floor: message.floor, x: message.x, y: message.y, until: performance.now() + SHOW_MS });
    if (this.pings.length > 4) this.pings.shift();
  }

  /** 매 프레임: 지금 보이는 층 기준으로 다시 그린다 */
  draw(floor: FloorId) {
    const now = performance.now();
    this.pings = this.pings.filter((ping) => ping.until > now);
    this.gfx.clear();
    for (const text of this.texts) text.setVisible(false);
    const cam = this.scene.cameras.main;
    const w = cam.width;
    const h = cam.height;
    // scrollFactor 0 이어도 카메라 확대는 적용되므로, 화면 좌표를 거꾸로 풀어 그린다.
    const z = cam.zoom || 1;
    const ux = (x: number) => (x - w / 2) / z + w / 2;
    const uy = (y: number) => (y - h / 2) / z + h / 2;
    let otherRow = 0;
    this.pings.forEach((ping, index) => {
      const alpha = Math.min(1, (ping.until - now) / 800);
      const text = this.text(index);
      text.setAlpha(alpha).setVisible(true).setScale(1 / z);
      if (ping.floor !== floor) {
        text.setText(`🔊 ${FLOOR_LABEL[ping.floor] ?? ping.floor}에서 ${LABEL[ping.kind]}`);
        text.setPosition(ux(w / 2), uy(64 + otherRow * 20)).setOrigin(0.5, 0);
        otherRow += 1;
        return;
      }
      // 월드 좌표 → 화면 좌표
      const sx = (ping.x - cam.worldView.x) * cam.zoom;
      const sy = (ping.y - cam.worldView.y) * cam.zoom;
      const margin = 34;
      const inside = sx > margin && sx < w - margin && sy > margin && sy < h - margin;
      const color = ping.kind === "SCREAM" ? 0xf9a8d4 : 0xfbbf24;
      if (inside) {
        const r = 14 + ((now / 12) % 22);
        this.gfx.lineStyle(3 / z, color, alpha).strokeCircle(ux(sx), uy(sy), r / z);
        text.setText(LABEL[ping.kind]).setPosition(ux(sx), uy(sy - 34)).setOrigin(0.5, 0.5);
        return;
      }
      const cx = w / 2;
      const cy = h / 2;
      const angle = Math.atan2(sy - cy, sx - cx);
      const scale = Math.min((w / 2 - margin) / Math.abs(Math.cos(angle) || 1e-6), (h / 2 - margin) / Math.abs(Math.sin(angle) || 1e-6));
      const ax = cx + Math.cos(angle) * scale;
      const ay = cy + Math.sin(angle) * scale;
      const tip = 18;
      this.gfx.fillStyle(color, alpha);
      this.gfx.fillTriangle(
        ux(ax + Math.cos(angle) * tip), uy(ay + Math.sin(angle) * tip),
        ux(ax + Math.cos(angle + 2.5) * tip), uy(ay + Math.sin(angle + 2.5) * tip),
        ux(ax + Math.cos(angle - 2.5) * tip), uy(ay + Math.sin(angle - 2.5) * tip),
      );
      text.setText(LABEL[ping.kind]).setPosition(ux(ax - Math.cos(angle) * 26), uy(ay - Math.sin(angle) * 26)).setOrigin(0.5, 0.5);
    });
  }

  private text(index: number): Phaser.GameObjects.Text {
    while (this.texts.length <= index) {
      this.texts.push(this.scene.add.text(0, 0, "", {
        fontFamily: "sans-serif",
        fontSize: "13px",
        color: "#fde68a",
        stroke: "#000000",
        strokeThickness: 3,
      }).setScrollFactor(0).setDepth(61));
    }
    return this.texts[index];
  }
}
