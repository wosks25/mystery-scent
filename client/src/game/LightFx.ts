import { FURNITURE, ZONES, type FloorId } from "@mystery/shared";
import Phaser from "phaser";

/**
 * 3단계 조명.
 * - 손전등: 동적 조명(this.lights)의 원뿔 빛(addConeLight)이 내가 향한 쪽 바닥·벽을 비춘다.
 *   조명은 스프라이트 묶음 그리기를 끊으므로 바닥·벽 타일에만 켠다 (가구·캐릭터·이름표 제외).
 *   시야 판정(서버·shared/vision)과 정전 80px 규칙은 건드리지 않는다. 그냥 보이는 연출이다.
 * - 총구 섬광·폭발 빛·CCTV 모니터·정전 비상등: maxLights 를 쓰지 않는 PointLight 게임 오브젝트.
 *   전부 시야 막(depth 20)보다 아래라서 시야 밖에서 난 섬광이 위치를 드러내지 않는다.
 */
const LIGHT_DEPTH = 19.8;
const CONE_RADIUS = 300;

export class LightFx {
  private readonly webgl: boolean;
  private enabled = true;
  private lit: Phaser.GameObjects.GameObject[] = [];
  private floorLit = false;
  private cone?: Phaser.GameObjects.Light;
  private cctvGlows: Phaser.GameObjects.PointLight[] = [];
  private emergency: Phaser.GameObjects.PointLight[] = [];
  private flashes = new Set<Phaser.GameObjects.PointLight>();

  constructor(private readonly scene: Phaser.Scene) {
    this.webgl = scene.renderer.type === Phaser.WEBGL;
    if (this.webgl) {
      scene.lights.setAmbientColor(0xffffff);
    }
  }

  /** 층을 새로 그린 뒤 호출: 바닥·벽에 조명을 켜고 CCTV·비상등을 놓는다 */
  setWorld(floor: FloorId, nodes: Phaser.GameObjects.GameObject[]): void {
    this.clearFloorLights();
    if (!this.webgl) return;
    // 바닥(0~0.5)·벽(1) 타일만. 가구(1.6)·소품·이름표는 제외
    this.lit = nodes.filter((node) => {
      const depth = (node as unknown as { depth?: number }).depth ?? 99;
      return depth <= 1.05 && "setLighting" in node && !(node instanceof Phaser.GameObjects.Graphics);
    });
    for (const item of FURNITURE) {
      if (item.floor !== floor || item.kind !== "cctv") continue;
      this.cctvGlows.push(this.point(item.x, item.y + 6, 0x7dd3fc, 70, 0.35));
    }
    for (const portal of ZONES[floor]?.portals ?? []) {
      if (portal.kind === "elevator") continue;
      this.emergency.push(this.point(portal.x, portal.y - 24, 0xef4444, 80, 0.4).setVisible(false));
    }
    this.applyEnabled();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.applyEnabled();
  }

  /**
   * 매 프레임. me: 내 위치 (없으면 원뿔 끔), angle: 바라보는 방향(라디안).
   * 정전이면 CCTV 불빛이 꺼지고 계단·출구 비상등이 깜빡인다.
   */
  update(me: { x: number; y: number } | null, flashlight: boolean, angle: number, blackout: boolean): void {
    if (!this.webgl) return;
    const coneOn = this.enabled && flashlight && me !== null;
    if (coneOn && me) {
      if (!this.cone) this.cone = this.scene.lights.addConeLight(me.x, me.y, CONE_RADIUS, 0xfff1c9, 1.1, angle, Math.PI / 5, Math.PI / 3);
      this.cone.x = me.x;
      this.cone.y = me.y;
      this.cone.setConeRotation(angle);
    } else {
      this.removeCone();
    }
    this.lightFloor(coneOn);
    const pulse = 0.25 + 0.2 * Math.abs(Math.sin(performance.now() / 380));
    for (const light of this.emergency) {
      light.setVisible(this.enabled && blackout);
      light.intensity = pulse;
    }
    for (const glow of this.cctvGlows) glow.setVisible(this.enabled && !blackout);
  }

  /** 순간 섬광 (총구·폭발). 트윈으로 꺼지고 바로 지운다 */
  flash(x: number, y: number, color: number, radius: number, peak: number, ms: number): void {
    if (!this.webgl || !this.enabled) return;
    const light = this.point(x, y, color, radius, peak);
    this.flashes.add(light);
    this.scene.tweens.add({
      targets: light,
      intensity: 0,
      duration: ms,
      ease: "Cubic.easeOut",
      onComplete: () => {
        this.flashes.delete(light);
        light.destroy();
      },
    });
  }

  destroy(): void {
    this.clearFloorLights();
    for (const light of this.flashes) light.destroy();
    this.flashes.clear();
    this.removeCone();
    if (this.webgl) this.scene.lights.disable();
  }

  private applyEnabled(): void {
    if (!this.webgl) return;
    if (this.enabled) this.scene.lights.enable();
    else this.scene.lights.disable();
    if (!this.enabled) {
      this.removeCone();
      for (const glow of [...this.cctvGlows, ...this.emergency]) glow.setVisible(false);
    }
  }

  /** 바닥·벽을 조명 셰이더로 그리는 것은 비싸다. 비출 손전등이 켜져 있을 때만 쓴다. */
  private lightFloor(on: boolean): void {
    if (this.floorLit === on) return;
    this.floorLit = on;
    for (const node of this.lit) (node as unknown as { setLighting?: (on: boolean) => void }).setLighting?.(on);
  }

  private point(x: number, y: number, color: number, radius: number, intensity: number): Phaser.GameObjects.PointLight {
    return this.scene.lights.addPointLight(x, y, color, radius, intensity).setDepth(LIGHT_DEPTH);
  }

  private removeCone(): void {
    if (!this.cone) return;
    this.scene.lights.removeLight(this.cone);
    this.cone = undefined;
  }

  private clearFloorLights(): void {
    for (const glow of [...this.cctvGlows, ...this.emergency]) glow.destroy();
    this.cctvGlows = [];
    this.emergency = [];
    // 바닥 노드는 층을 다시 그릴 때 MainScene 이 지운다
    this.lit = [];
    this.floorLit = false;
  }
}
