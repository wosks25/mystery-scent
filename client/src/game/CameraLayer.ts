import type { CameraLightView, FloorId, MyCamera } from "@mystery/shared";
import Phaser from "phaser";
import { serverNow } from "../bridge/serverClock";

/** 붉은 점이 깜빡이는 간격과 켜져 있는 시간 */
const BLINK_MS = 2000;
const LIT_MS = 450;
/** 조명(19.8) 위, 화면 어둠(19.9)·시야 밖 안개(20) 아래 */
const DOT_DEPTH = 19.86;

/**
 * 감시카메라: 깜빡이는 붉은 점(시야 안이면 누구나)과 내가 설치한 카메라(나만).
 * 카메라로 보는 중이면 화면이 anchor 를 따라간다.
 */
export class CameraLayer {
  /** 내가 설치한 카메라 */
  mine: MyCamera[] = [];
  /** 지금 보고 있는 내 카메라 */
  viewing: MyCamera | null = null;
  /** 카메라 시점일 때 화면이 따라갈 자리 */
  readonly anchor: Phaser.GameObjects.Container;
  private readonly dots: Phaser.GameObjects.Graphics;
  private readonly bodies: Phaser.GameObjects.Graphics;
  private lit: CameraLightView[] = [];

  constructor(scene: Phaser.Scene) {
    this.anchor = scene.add.container(0, 0);
    this.bodies = scene.add.graphics().setDepth(3);
    this.dots = scene.add.graphics().setDepth(DOT_DEPTH);
  }

  watch(camera: MyCamera | null): void {
    this.viewing = camera;
    if (camera) this.anchor.setPosition(camera.x, camera.y);
  }

  sync(lights: CameraLightView[], floor: FloorId, canSee: (x: number, y: number) => boolean): void {
    this.lit = lights.filter((light) => light.inSight && light.floor === floor && canSee(light.x, light.y));
    this.bodies.clear();
    for (const { floor: on, x, y } of this.mine) {
      if (on !== floor) continue;
      this.bodies.fillStyle(0x0f172a, 1).fillRoundedRect(x - 10, y - 7, 20, 14, 3);
      this.bodies.lineStyle(2, 0x94a3b8, 1).strokeRoundedRect(x - 10, y - 7, 20, 14, 3);
      this.bodies.fillStyle(0x38bdf8, 1).fillCircle(x - 2, y, 4);
    }
  }

  /** 매 프레임: 2초마다 한 번 켜졌다 서서히 꺼진다 (서버 시각 기준이라 모두 같은 때에 본다) */
  draw(): void {
    this.dots.clear();
    const age = serverNow() % BLINK_MS;
    if (age >= LIT_MS) return;
    const glow = 1 - age / LIT_MS;
    for (const { x, y } of this.lit) {
      this.dots.fillStyle(0xff1f3d, 0.35 * glow).fillCircle(x + 6, y - 3, 7);
      this.dots.fillStyle(0xff3b4e, Math.min(1, glow * 1.6)).fillCircle(x + 6, y - 3, 2.5);
    }
  }
}
