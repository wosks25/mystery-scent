import Phaser from "phaser";
import type { Gender } from "@mystery/shared";
import { idleFrame, type Dir } from "./assets";

/** 16x32 도트 → 화면에서 24x48px */
const SCALE = 1.5;
/** 발이 몸 중심보다 14px 아래에 오도록 그림 위치 */
const SPRITE_Y = 14 - (32 * SCALE) / 2;
const SNAP_DISTANCE = 160;

/**
 * 플레이어/NPC 캐릭터: 피부·머리(고정색) + 옷(tint) 2장 스프라이트. 남·여 그림이 따로 있다.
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
  /** 내 캐릭터: 서버 좌표 보간 대신 예측 좌표(place)로 직접 움직인다. */
  private predicted = false;
  private sex: "m" | "f";

  constructor(scene: Phaser.Scene, x: number, y: number, clothColor: number, text: string, onSelect?: () => void, gender: Gender | "" = "MALE") {
    this.sex = gender === "FEMALE" ? "f" : "m";
    this.targetX = x;
    this.targetY = y;
    this.ring = scene.add.ellipse(0, 14, 34, 14).setStrokeStyle(3, 0xf43f5e, 1).setVisible(false);
    const shadow = scene.add.ellipse(0, 14, 22, 7, 0x000000, 0.35);
    this.base = scene.add.sprite(0, SPRITE_Y, `char_${this.sex}_base`, 0).setScale(SCALE);
    this.cloth = scene.add.sprite(0, SPRITE_Y, `char_${this.sex}_cloth`, 0).setScale(SCALE).setTint(clothColor);
    this.container = scene.add.container(x, y, [this.ring, shadow, this.cloth, this.base]).setDepth(5);
    this.label = scene.add.text(x, y - 42, text, {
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

  setDepth(depth: number): void {
    this.container.setDepth(depth);
    this.label.setDepth(depth + 1);
  }

  setPredicted(predicted: boolean): void {
    this.predicted = predicted;
  }

  /** 예측 좌표로 바로 옮기고 걷기 애니메이션을 맞춘다 (내 캐릭터 전용, 매 프레임) */
  place(x: number, y: number): void {
    const c = this.container;
    const dx = x - c.x;
    const dy = y - c.y;
    this.targetX = x;
    this.targetY = y;
    c.setPosition(x, y);
    this.label.setPosition(x, y - 42);
    this.animate(dx, dy, Math.hypot(dx, dy) > 0.3);
  }

  /** 매 프레임 호출: 보간 이동 + 애니메이션 */
  step(deltaMs: number): void {
    if (this.predicted) return;
    const c = this.container;
    const dx = this.targetX - c.x;
    const dy = this.targetY - c.y;
    const dist = Math.hypot(dx, dy);
    const k = Math.min(1, (deltaMs / 1000) * 14);
    c.setPosition(c.x + dx * k, c.y + dy * k);
    this.label.setPosition(c.x, c.y - 42);
    this.animate(dx, dy, dist > 1.5);
  }

  private animate(dx: number, dy: number, moving: boolean): void {
    if (moving) {
      this.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
    }
    if (moving) {
      const key = `walk-${this.dir}`;
      if (!this.walking || this.base.anims.currentAnim?.key !== `char_${this.sex}_base-${key}`) {
        this.base.play(`char_${this.sex}_base-${key}`, true);
        this.cloth.play(`char_${this.sex}_cloth-${key}`, true);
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

  /** 성별 그림 바꾸기 (게임 시작 때 프로필이 정해지면) */
  setGender(gender: Gender | ""): void {
    const sex = gender === "FEMALE" ? "f" : "m";
    if (sex === this.sex) return;
    this.sex = sex;
    this.walking = false;
    this.base.stop();
    this.cloth.stop();
    this.base.setTexture(`char_${sex}_base`, idleFrame(this.dir));
    this.cloth.setTexture(`char_${sex}_cloth`, idleFrame(this.dir));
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
