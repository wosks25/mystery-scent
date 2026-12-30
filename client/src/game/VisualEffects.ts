import Phaser from "phaser";

/**
 * 1단계 화면 분위기: 카메라 색보정(ColorMatrix) + 비네팅 + 아주 옅은 필름 그레인.
 * 맵마다 기본 톤이 다르고, 정전·은신 상태가 겹치면 트윈으로 부드럽게 바뀐다.
 * WebGL 이 아니거나 카메라 필터가 없으면 아무것도 하지 않는다 (Canvas 폴백).
 * 낮은 품질(low)에서는 필터와 그레인을 끈다.
 */
export type MapTone = "MANSION" | "HYANGSU" | "SAJOE";

interface Tone {
  sat: number;
  bright: number;
  contrast: number;
  r: number;
  g: number;
  b: number;
  vigRadius: number;
  vigStrength: number;
}

/** 맵 기본 톤 */
const MAP_TONES: Record<MapTone, Tone> = {
  // 색이 단서다 (피·흙·물 발자국, 플레이어 옷 색, 피 얼룩). 채도는 아주 조금만 빼고 톤만 살짝 입힌다.
  // 맨션: 차분한 누아르
  MANSION: { sat: -0.08, bright: 0.95, contrast: 0.05, r: 1, g: 0.98, b: 0.97, vigRadius: 0.7, vigStrength: 0.22 },
  // 향수(펜션·해변·여객선): 서늘한 청회색 밤
  HYANGSU: { sat: -0.05, bright: 0.95, contrast: 0.04, r: 0.95, g: 0.99, b: 1.04, vigRadius: 0.7, vigStrength: 0.22 },
  // 사죄(학교): 낡은 형광등의 차가운 녹회색
  SAJOE: { sat: -0.06, bright: 0.96, contrast: 0.03, r: 0.96, g: 1.02, b: 0.97, vigRadius: 0.7, vigStrength: 0.2 },
};

const GRAIN_ALPHA = 0.03;
const TWEEN_MS = 700;

export class VisualEffects {
  private readonly grade?: Phaser.Filters.ColorMatrix;
  private readonly vignette?: Phaser.Filters.Vignette;
  private readonly grain?: Phaser.GameObjects.TileSprite;
  /** 지금 화면에 걸린 값 (트윈 대상) */
  private readonly cur: Tone = { ...MAP_TONES.MANSION };
  private key = "";
  private enabled = true;
  private tween?: Phaser.Tweens.Tween;
  private flicker?: Phaser.Tweens.Tween;
  private wasBlackout = false;

  constructor(private readonly scene: Phaser.Scene) {
    const camera = scene.cameras.main;
    const webgl = scene.renderer.type === Phaser.WEBGL;
    if (webgl && camera.filters) {
      this.grade = camera.filters.internal.addColorMatrix();
      this.vignette = camera.filters.internal.addVignette(0.5, 0.5, this.cur.vigRadius, this.cur.vigStrength, 0x05070d);
      this.apply();
    }
    if (webgl && scene.textures.exists("fx_grain")) {
      // 시야 막(depth 20) 바로 아래: 보이는 곳에만 아주 옅게 얹힌다
      this.grain = scene.add.tileSprite(0, 0, 64, 64, "fx_grain")
        .setScrollFactor(0)
        .setOrigin(0.5)
        .setDepth(19.9)
        .setAlpha(GRAIN_ALPHA)
        .setBlendMode(Phaser.BlendModes.MULTIPLY);
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.grade) this.grade.active = on;
    if (this.vignette) this.vignette.active = on;
    this.grain?.setVisible(on);
  }

  /** 상태가 바뀌었을 때만 목표 톤으로 트윈한다 */
  setState(map: MapTone, blackout: boolean, stealth: boolean): void {
    if (blackout && !this.wasBlackout) this.blackoutFlicker();
    this.wasBlackout = blackout;
    const key = `${map}|${blackout}|${stealth}`;
    if (key === this.key) return;
    const first = this.key === "";
    this.key = key;
    const base = MAP_TONES[map];
    const target: Tone = { ...base };
    if (blackout) {
      // 정전: 채도 더 빼고 비네팅을 강하게 (가운데 80px 시야는 가리지 않을 만큼)
      target.sat -= 0.1;
      target.bright *= 0.95;
      target.vigRadius = 0.6;
      target.vigStrength = 0.4;
    }
    if (stealth) {
      // 은신: 살짝 바랜 색과 어두운 테두리로 "지금 숨어 있다"를 알린다
      target.sat -= 0.12;
      target.vigRadius -= 0.05;
      target.vigStrength += 0.14;
    }
    this.tween?.stop();
    if (first) {
      Object.assign(this.cur, target);
      this.apply();
      return;
    }
    this.tween = this.scene.tweens.add({
      targets: this.cur,
      ...target,
      duration: TWEEN_MS,
      ease: "Sine.easeInOut",
      onUpdate: () => this.apply(),
    });
  }

  /** 매 프레임: 그레인을 화면에 맞추고 살짝 흔들어 살아 있는 느낌을 준다 */
  update(): void {
    const grain = this.grain;
    if (!grain || !this.enabled) return;
    const cam = this.scene.cameras.main;
    const z = cam.zoom || 1;
    // scrollFactor 0 이어도 확대는 적용되므로 화면 크기를 확대 배율로 나눈 크기로 깐다
    grain.setPosition(cam.width / 2, cam.height / 2).setSize(cam.width / z + 4, cam.height / z + 4);
    grain.tilePositionX = Math.random() * 128;
    grain.tilePositionY = Math.random() * 128;
  }

  destroy(): void {
    this.tween?.stop();
    this.flicker?.stop();
    this.grain?.destroy();
    // 카메라 필터는 장면 종료 때 카메라와 함께 정리된다
  }

  /** 정전 순간 형광등이 꺼지듯 두세 번 깜빡인다 */
  private blackoutFlicker(): void {
    if (!this.enabled || !this.grade) return;
    this.flicker?.stop();
    const pulse = { dim: 0 };
    this.flicker = this.scene.tweens.add({
      targets: pulse,
      dim: 1,
      duration: 90,
      yoyo: true,
      repeat: 2,
      onUpdate: () => this.apply(pulse.dim),
      onComplete: () => this.apply(),
    });
  }

  private apply(dim = 0): void {
    const cm = this.grade?.colorMatrix;
    if (cm) {
      const t = this.cur;
      cm.reset();
      cm.saturate(t.sat);
      cm.brightness(t.bright * (1 - dim * 0.55), true);
      cm.contrast(t.contrast, true);
      cm.multiply([t.r, 0, 0, 0, 0, 0, t.g, 0, 0, 0, 0, 0, t.b, 0, 0, 0, 0, 0, 1, 0], true);
    }
    if (this.vignette) {
      this.vignette.radius = this.cur.vigRadius;
      this.vignette.strength = this.cur.vigStrength;
    }
  }
}
