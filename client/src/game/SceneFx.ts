import { mapOfFloor, type ColdView, type FloorId, type SoundMessage } from "@mystery/shared";
import Phaser from "phaser";
import { loadGraphicsQuality, type GraphicsQuality } from "../bridge/graphicsPref";
import { ColdFog } from "./ColdFog";
import { FxParticles } from "./FxParticles";
import { ensureFxTextures } from "./FxTextures";
import { buildGroundShadows } from "./GroundShadows";
import { LightFx } from "./LightFx";
import { VisualEffects, type MapTone } from "./VisualEffects";

export interface FxFrame {
  floor: FloorId;
  /** 내 (예측) 위치. 유령·관전·로비면 null */
  me: { x: number; y: number } | null;
  /** 손전등을 켰는지 */
  flashlight: boolean;
  /** 바라보는 방향 (라디안) */
  angle: number;
  /** 지금 보이는 층이 정전 중인지 (비상등·CCTV 불빛용) */
  blackout: boolean;
  /** 내 시야가 정전으로 좁아졌는지 (화면 톤용) */
  dark: boolean;
  stealth: boolean;
}

/**
 * 그래픽 연출 묶음: 색보정·비네팅(VisualEffects), 접지 음영(GroundShadows),
 * 조명(LightFx), 파티클(FxParticles). MainScene 은 이 클래스만 부른다.
 * 게임 규칙·시야 계산과는 무관한 순수 연출이며, 품질 "low" 면 필터·조명·파티클을 끈다.
 */
export class SceneFx {
  private readonly visual: VisualEffects;
  private readonly lights: LightFx;
  private readonly particles: FxParticles;
  private readonly coldFog: ColdFog;
  private shadows: Phaser.GameObjects.RenderTexture | null = null;
  private quality: GraphicsQuality;

  constructor(private readonly scene: Phaser.Scene) {
    ensureFxTextures(scene.textures);
    this.visual = new VisualEffects(scene);
    this.lights = new LightFx(scene);
    this.particles = new FxParticles(scene);
    this.coldFog = new ColdFog(scene);
    this.quality = loadGraphicsQuality();
    this.setQuality(this.quality);
  }

  getQuality(): GraphicsQuality {
    return this.quality;
  }

  setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const on = quality === "high";
    this.visual.setEnabled(on);
    this.lights.setEnabled(on);
    this.particles.setEnabled(on);
    this.coldFog.setEnabled(on);
  }

  /** 층을 새로 그린 직후 */
  onFloor(floor: FloorId, nodes: Phaser.GameObjects.GameObject[]): void {
    this.shadows?.destroy();
    this.shadows = buildGroundShadows(this.scene, floor);
    this.lights.setWorld(floor, nodes);
    this.particles.setWorld(floor);
    this.coldFog.clear();
  }

  /** 드라이아이스 냉기 안개 (모두에게 공개된 자리) */
  syncColds(colds: ColdView[], floor: FloorId, now: number): void {
    this.coldFog.sync(colds, floor, now);
  }

  update(frame: FxFrame): void {
    const tone = mapOfFloor(frame.floor).id as MapTone;
    this.visual.setState(tone, frame.dark, frame.stealth);
    this.visual.update();
    this.lights.update(frame.me, frame.flashlight, frame.angle, frame.blackout);
    this.particles.update();
  }

  /** 총성·폭발음: 같은 층이고 위치를 알면 그 자리에 섬광 (소리 방향 표시가 꺼진 방은 위치가 없다) */
  onSound(message: SoundMessage, floor: FloorId): void {
    if (message.floor !== floor || message.x === undefined || message.y === undefined) return;
    if (message.kind === "GUNSHOT") this.lights.flash(message.x, message.y, 0xffe2a8, 140, 1.4, 220);
  }

  /** 폭발로 방이 그을린 순간 (ScorchLayer 와 같은 때) */
  onExplosion(x: number, y: number): void {
    this.lights.flash(x, y, 0xff8a3c, 320, 2, 900);
    this.particles.explosion(x, y);
  }

  /** 피웅덩이가 있는 시체가 내 눈앞에서 막 생겼을 때 */
  onFreshCorpse(x: number, y: number): void {
    this.particles.bloodBurst(x, y);
  }

  destroy(): void {
    this.shadows?.destroy();
    this.shadows = null;
    this.visual.destroy();
    this.lights.destroy();
    this.particles.destroy();
    this.coldFog.clear();
  }
}
