import Phaser from "phaser";
import { idleFrame, type Dir } from "./assets";

const SCALE = 1.35;
const SNAP_DISTANCE = 160;

/**
 * 플레이어/NPC 캐릭터: 피부·머리(고정색) + 옷(tint) 2장 스프라이트.
 * 서버 좌표(20Hz)를 목표로 부드럽게 보간하고, 이동 방향에 맞춰 걷기 애니메이션을 재생한다.
 */
export class ActorSprite {
  readonly container: Phaser.GameObjects.Container;
  private readonly base: Phaser.GameObjects.Sprite;
  private readonly cloth: Phaser.GameObjects.Sprite;
  private readonly ring: Phaser.GameObjects.Ellipse;
  readonly label: Phaser.GameObjects.Text;
  private targetX: number;
  private targetY: number;
  private dir: Dir = "down";
  private walking = false;

  constructor(scene: Phaser.Scene, x: number, y: number, clothColor: number, text: string, onSelect?: () => void) {
    this.targetX = x;
    this.targetY = y;
    this.ring = scene.add.ellipse(0, 14, 34, 14).setStrokeStyle(3, 0xf43f5e, 1).setVisible(false);
    this.base = scene.add.sprite(0, -4, "char_base", 0).setScale(SCALE);
    this.cloth = scene.add.sprite(0, -4, "char_cloth", 0).setScale(SCALE).setTint(clothColor);
    this.container = scene.add.container(x, y, [this.ring, this.cloth, this.base]).setDepth(5);
    this.label = scene.add.text(x, y - 30, text, {
      fontFamily: "Malgun Gothic, sans-serif",
      fontSize: "14px",
      color: "#f8fafc",
      stroke: "#020617",
      strokeThickness: 4,
      align: "center",
    }).setOrigin(0.5, 1).setDepth(6);
    if (onSelect) {
      this.container.setSize(36, 46);
      this.container.setInteractive({ useHandCursor: true });
      this.container.on("pointerdown", onSelect);
    }
  }

  setTarget(x: number, y: number): void {
    this.targetX = x;
    this.targetY = y;
    if (Math.hypot(x - this.container.x, y - this.container.y) > SNAP_DISTANCE) {
      this.container.setPosition(x, y);
    }
  }

  /** 매 프레임 호출: 보간 이동 + 애니메이션 */
  step(deltaMs: number): void {
    const c = this.container;
    const dx = this.targetX - c.x;
    const dy = this.targetY - c.y;
    const dist = Math.hypot(dx, dy);
    const k = Math.min(1, (deltaMs / 1000) * 14);
    c.setPosition(c.x + dx * k, c.y + dy * k);
    this.label.setPosition(c.x, c.y - 30);
    const moving = dist > 1.5;
    if (moving) {
      this.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
    }
    if (moving) {
      const key = `walk-${this.dir}`;
      if (!this.walking || this.base.anims.currentAnim?.key !== `char_base-${key}`) {
        this.base.play(`char_base-${key}`, true);
        this.cloth.play(`char_cloth-${key}`, true);
      }
      this.walking = true;
    } else if (this.walking) {
      this.base.stop();
      this.cloth.stop();
      this.base.setFrame(idleFrame(this.dir));
      this.cloth.setFrame(idleFrame(this.dir));
      this.walking = false;
    }
  }

  setClothColor(color: number): void {
    this.cloth.setTint(color);
  }

  setText(text: string): void {
    this.label.setText(text);
  }

  setSelected(selected: boolean): void {
    this.ring.setVisible(selected);
  }

  setMine(mine: boolean): void {
    this.label.setColor(mine ? "#fde68a" : "#f8fafc");
  }

  setAlpha(alpha: number): void {
    this.container.setAlpha(alpha);
    this.label.setAlpha(alpha);
  }

  destroy(): void {
    this.container.destroy();
    this.label.destroy();
  }
}
