import { ZONES, type FloorId } from "@mystery/shared";
import Phaser from "phaser";

/**
 * 4단계 파티클 (텍스처는 FxTextures 가 코드로 만든 작은 점·선).
 * - 야외(해변·운동장·주차장)와 옥상: 화면 안에서만 생기는 빗줄기
 * - 창고: 아주 느리게 떠다니는 먼지
 * - 폭발: 짧은 불꽃·연기 버스트 (ScorchLayer 그을림과 같은 순간)
 * - 시체가 내 눈앞에서 생기고 피웅덩이가 있을 때: 짧은 핏방울
 * 낮은 품질(low)에서는 전부 끈다. 핏방울·불꽃은 시야 막(depth 20) 아래라 시야 밖에서는 안 보인다.
 */
export class FxParticles {
  private enabled = true;
  private rain?: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly rainZone = new Phaser.Geom.Rectangle(0, 0, 10, 10);
  private dust: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private sparks?: Phaser.GameObjects.Particles.ParticleEmitter;
  private smoke?: Phaser.GameObjects.Particles.ParticleEmitter;
  private blood?: Phaser.GameObjects.Particles.ParticleEmitter;
  private rainy = false;

  constructor(private readonly scene: Phaser.Scene) {
    if (!scene.textures.exists("fx_dot")) return;
    this.sparks = scene.add.particles(0, 0, "fx_dot", {
      emitting: false,
      speed: { min: 120, max: 320 },
      lifespan: { min: 300, max: 600 },
      scale: { start: 0.9, end: 0 },
      tint: [0xffd27a, 0xff9a3c, 0xff5a1f],
      blendMode: Phaser.BlendModes.ADD,
    }).setDepth(19.6);
    this.smoke = scene.add.particles(0, 0, "fx_dot", {
      emitting: false,
      speed: { min: 15, max: 60 },
      lifespan: { min: 900, max: 1500 },
      scale: { start: 2.2, end: 4.5 },
      alpha: { start: 0.45, end: 0 },
      tint: 0x2a2523,
    }).setDepth(19.5);
    this.blood = scene.add.particles(0, 0, "fx_dot", {
      emitting: false,
      speed: { min: 30, max: 110 },
      lifespan: { min: 220, max: 380 },
      scale: { start: 0.55, end: 0.15 },
      tint: 0x8e0f1c,
    }).setDepth(4.6);
  }

  /** 층을 새로 그린 뒤 호출: 비·먼지를 그 층에 맞게 다시 만든다 */
  setWorld(floor: FloorId): void {
    for (const emitter of this.dust) emitter.destroy();
    this.dust = [];
    const zone = ZONES[floor];
    if (!zone || !this.scene.textures.exists("fx_dot")) return;
    this.rainy = Boolean(zone.muddy) || floor === "ROOFTOP";
    if (this.rainy && !this.rain) this.makeRain();
    for (const room of zone.rooms) {
      if (!room.name.includes("창고")) continue;
      const emitter = this.scene.add.particles(0, 0, "fx_dot", {
        frequency: 420,
        quantity: 1,
        lifespan: { min: 4000, max: 6500 },
        speed: { min: 3, max: 10 },
        scale: { min: 0.2, max: 0.45 },
        alpha: { start: 0.28, end: 0 },
        tint: 0xd8ccae,
        emitZone: { type: "random", source: new Phaser.Geom.Rectangle(room.x + 10, room.y + 10, room.w - 20, room.h - 20) },
      }).setDepth(4.5);
      this.dust.push(emitter);
    }
    this.applyEnabled();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.applyEnabled();
  }

  /** 매 프레임: 빗줄기가 생기는 구역을 지금 화면에 맞춘다 */
  update(): void {
    if (!this.rain || !this.rain.emitting) return;
    const view = this.scene.cameras.main.worldView;
    this.rainZone.setTo(view.x - 60, view.y - 40, view.width + 120, view.height);
  }

  explosion(x: number, y: number): void {
    if (!this.enabled) return;
    this.sparks?.explode(28, x, y);
    this.smoke?.explode(12, x, y);
  }

  bloodBurst(x: number, y: number): void {
    if (!this.enabled) return;
    this.blood?.explode(9, x, y);
  }

  destroy(): void {
    for (const emitter of this.dust) emitter.destroy();
    this.dust = [];
    this.rain?.destroy();
    this.sparks?.destroy();
    this.smoke?.destroy();
    this.blood?.destroy();
  }

  private makeRain(): void {
    this.rain = this.scene.add.particles(0, 0, "fx_streak", {
      frequency: 28,
      quantity: 3,
      lifespan: { min: 450, max: 650 },
      speedY: { min: 720, max: 900 },
      speedX: { min: -140, max: -100 },
      rotate: 9,
      scaleY: { min: 1, max: 1.6 },
      alpha: { start: 0.38, end: 0.08 },
      tint: 0xc4d6ff,
      emitZone: { type: "random", source: this.rainZone },
    }).setDepth(22);
  }

  private applyEnabled(): void {
    const rainOn = this.enabled && this.rainy;
    if (this.rain) {
      this.rain.emitting = rainOn;
      this.rain.setVisible(rainOn);
    }
    for (const emitter of this.dust) {
      emitter.emitting = this.enabled;
      emitter.setVisible(this.enabled);
    }
  }
}
