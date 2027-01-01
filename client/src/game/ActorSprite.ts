import Phaser from "phaser";
import { labelPx } from "../bridge/uiScalePref";
import { lookFrame, type Dir } from "./assets";
import type { LookRef } from "./looks";

/** 40x56 칸 그대로 그린다 (사람 키 약 50px) */
const SCALE = 1;
/** 칸 안에서 발바닥은 아래에서 2px 위(54줄). 발이 몸 중심보다 14px 아래에 오도록 그림 위치 */
const SPRITE_Y = 14 - (54 - 56 / 2) * SCALE;
const SNAP_DISTANCE = 160;

/**
 * 플레이어/NPC 캐릭터: 사람 그림(base) 위에 플레이어 색으로 물들인 옷(cloth)을 겹친다. 외모는 LookRef 로 고른다.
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
  private mine = false;
  /** 내 캐릭터: 서버 좌표 보간 대신 예측 좌표(place)로 직접 움직인다. */
  private predicted = false;
  private look: LookRef = { index: 0, cloth: true };
  /** 몸에 묻은 피: 옷 위에 붉은 얼룩 */
  private readonly blood: Phaser.GameObjects.Graphics;
  private readonly stun: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, x: number, y: number, clothColor: number, text: string, onSelect?: () => void) {
    this.targetX = x;
    this.targetY = y;
    this.ring = scene.add.ellipse(0, 14, 34, 14).setStrokeStyle(3, 0xf43f5e, 1).setVisible(false);
    // 발밑 그림자: 부드러운 타원 텍스처 (없으면 단색 타원). 컨테이너와 함께 은신 반투명·유령 투명도를 따른다.
    const shadow = scene.textures.exists("fx_softshadow")
      ? scene.add.image(0, 15, "fx_softshadow").setDisplaySize(28, 10).setAlpha(0.85)
      : scene.add.ellipse(0, 14, 22, 7, 0x000000, 0.35);
    this.base = scene.add.sprite(0, SPRITE_Y, "people_base", 0).setScale(SCALE);
    this.cloth = scene.add.sprite(0, SPRITE_Y, "people_cloth", 0).setScale(SCALE).setTint(clothColor);
    this.blood = scene.add.graphics().setVisible(false);
    // 얼룩 위치는 몸통·팔·다리 (40x56 칸 기준, 몸 중심 0,0)
    this.blood.fillStyle(0xb10f1f, 0.9);
    for (const [bx, by, r] of [[-6, -6, 4.5], [5, -2, 3.5], [-2, 5, 3], [8, -12, 2.5], [-9, 2, 2.5], [3, 12, 2.5], [-4, -14, 2]] as const) this.blood.fillCircle(bx, by, r);
    this.blood.fillStyle(0x7f0a14, 0.9);
    for (const [bx, by, r] of [[-5, -5, 2], [6, -1, 1.6], [2, 13, 1.4]] as const) this.blood.fillCircle(bx, by, r);
    this.stun = scene.add.text(0, -40, "🌶 멈춤", { fontFamily: "sans-serif", fontSize: "11px", color: "#fdba74", stroke: "#000000", strokeThickness: 3 }).setOrigin(0.5).setVisible(false);
    this.container = scene.add.container(x, y, [this.ring, shadow, this.base, this.cloth, this.blood, this.stun]).setDepth(5);
    this.label = scene.add.text(x, y - 42, text, {
      fontFamily: "Malgun Gothic, sans-serif",
      fontSize: labelPx(14),
      color: "#f8fafc",
      stroke: "#020617",
      strokeThickness: 4,
      align: "center",
    }).setOrigin(0.5, 1).setDepth(6);
    if (onSelect) {
      this.container.setSize(36, 46);
      this.container.setInteractive({ useHandCursor: true });
      // 캐릭터 위에 떠 있는 버튼(퀵슬롯·창)을 눌렀을 때는 뒤의 사람을 고르지 않는다
      this.container.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
        if (pointer.downElement === scene.game.canvas) onSelect();
      });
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
      const key = `people_base-${this.look.index}-${this.dir}`;
      if (!this.walking || this.base.anims.currentAnim?.key !== key) {
        this.base.play(key, true);
        if (this.look.cloth) this.cloth.play(`people_cloth-${this.look.index}-${this.dir}`, true);
      }
      this.walking = true;
    } else if (this.walking) {
      this.base.stop();
      this.cloth.stop();
      this.base.setFrame(lookFrame(this.look.index, this.dir));
      if (this.look.cloth) this.cloth.setFrame(lookFrame(this.look.index, this.dir));
      this.walking = false;
    }
  }

  /** 외모 바꾸기 (게임 시작 때 성별이 정해지면 다시 계산된다) */
  /** 몸에 피가 묻었으면 누구나 보이게 붉은 얼룩을 그린다 */
  setBloody(bloody: boolean): void {
    if (this.blood.visible !== bloody) this.blood.setVisible(bloody);
  }

  /** 후추스프레이를 맞아 멈춘 동안 머리 위 표시 */
  setStunned(stunned: boolean): void {
    if (this.stun.visible !== stunned) this.stun.setVisible(stunned);
  }

  setLook(look: LookRef): void {
    const cur = this.look;
    if (cur.index === look.index && cur.cloth === look.cloth) return;
    this.look = look;
    this.walking = false;
    this.base.stop();
    this.cloth.stop();
    this.base.setFrame(lookFrame(look.index, this.dir));
    this.cloth.setVisible(Boolean(look.cloth));
    if (look.cloth) this.cloth.setFrame(lookFrame(look.index, this.dir));
  }

  setClothColor(color: number): void {
    this.cloth.setTint(color);
  }

  /** 글씨 크기 설정이 바뀌었을 때 */
  refitLabel(): void {
    this.label.setFontSize(labelPx(14));
  }

  setText(text: string): void {
    this.label.setText(text);
  }

  setSelected(selected: boolean): void {
    this.ring.setVisible(selected);
  }

  setMine(mine: boolean): void {
    // setColor 는 색이 같아도 글자 그림을 새로 만들어 GPU 로 올린다. 바뀔 때만 부른다.
    if (this.mine === mine) return;
    this.mine = mine;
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
