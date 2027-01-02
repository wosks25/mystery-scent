import { FURNITURE, ZONES, type FloorId, type Room, type ScorchView, type Wall } from "@mystery/shared";
import Phaser from "phaser";
import { BOOM } from "./assets";

/** 폭발 직후 불길이 타는 시간 */
const FIRE_MS = 15000;
/** 불이 꺼진 뒤에도 연기가 피어오르는 시간 */
const SMOKE_MS = 26000;
/** 이 시간 안에 받은 폭발이면 섬광·흔들림을 보여준다 (늦게 들어온 사람에게는 그을린 흔적만) */
const FLASH_MS = 1500;

interface Drawn {
  key: string;
  nodes: Phaser.GameObjects.GameObject[];
  timers: Phaser.Time.TimerEvent[];
}

/**
 * 폭발로 그을린 방: 바닥·벽지가 검게 타고, 가구가 그을리며, 한동안 불길과 연기가 난다.
 * 그을림은 그 판이 끝날 때까지 남는다. (서버 state.scorches)
 * 깊이: 바닥(0.1) < 깔개(0.5) < 그을린 바닥(0.55) < 벽(1) < 그을린 벽(1.05) < 가구(1.6) < 그을린 가구(1.61~1.62) < 불(1.7) < 어둠(20)
 */
export class ScorchLayer {
  private readonly drawn = new Map<string, Drawn>();

  constructor(private readonly scene: Phaser.Scene) {}

  /** 층이 바뀌면 전부 지우고 새 층 기준으로 다시 그린다. */
  clear(): void {
    for (const item of this.drawn.values()) this.destroy(item);
    this.drawn.clear();
  }

  /** @returns 방금 터진(섬광을 보여준) 방. 카메라 흔들림 판단용 */
  sync(scorches: ScorchView[], floor: FloorId, now: number): Room[] {
    const fresh: Room[] = [];
    const seen = new Set<string>();
    for (const scorch of scorches) {
      if (scorch.floor !== floor) continue;
      seen.add(scorch.id);
      const key = `${scorch.id}@${scorch.at}`;
      if (this.drawn.get(scorch.id)?.key === key) continue;
      const old = this.drawn.get(scorch.id);
      if (old) this.destroy(old);
      const room = ZONES[floor].rooms.find((item) => item.name === scorch.room);
      if (!room) continue;
      const age = Math.max(0, now - scorch.at);
      this.drawn.set(scorch.id, this.draw(floor, room, age, key));
      if (age < FLASH_MS) fresh.push(room);
    }
    for (const [id, item] of this.drawn) {
      if (seen.has(id)) continue;
      this.destroy(item);
      this.drawn.delete(id);
    }
    return fresh;
  }

  private draw(floor: FloorId, room: Room, age: number, key: string): Drawn {
    const scene = this.scene;
    const nodes: Phaser.GameObjects.GameObject[] = [];
    const timers: Phaser.Time.TimerEvent[] = [];
    const fadeIn = (obj: Phaser.GameObjects.Components.Alpha & Phaser.GameObjects.GameObject, alpha: number) => {
      if (age >= FLASH_MS) {
        obj.setAlpha(alpha);
        return;
      }
      obj.setAlpha(0);
      scene.tweens.add({ targets: obj, alpha, duration: 900, ease: "Quad.easeOut" });
    };

    // 바닥 전체가 검게 탄다
    const ground = scene.add.tileSprite(room.x, room.y, room.w, room.h, "fx_scorch").setOrigin(0, 0).setDepth(0.55);
    fadeIn(ground, 0.97);
    nodes.push(ground);

    // 방 벽(벽지)도 그을린다
    for (const wall of ZONES[floor].walls) {
      const part = intersect(wall, room);
      if (!part) continue;
      const soot = scene.add.tileSprite(part.x, part.y, part.w, part.h, "fx_scorch").setOrigin(0, 0).setDepth(1.05);
      fadeIn(soot, 0.85);
      nodes.push(soot);
    }

    // 가구: 검게 그을린 덧칠 + 탄 자국
    const inside = FURNITURE.filter((item) => item.floor === floor && item.x > room.x && item.x < room.x + room.w && item.y > room.y && item.y < room.y + room.h);
    for (const item of inside) {
      const char = scene.add.image(item.x, item.y, `furn_${item.kind}`).setAngle(item.rot).setTint(0x120c0a).setDepth(1.61);
      fadeIn(char, item.kind === "rug" ? 0.9 : 0.72);
      const mark = scene.add.image(item.x, item.y, "fx_burn").setDepth(1.62)
        .setDisplaySize(Math.max(24, item.rect.w * 0.9), Math.max(24, item.rect.h * 0.9));
      fadeIn(mark, 0.8);
      nodes.push(char, mark);
    }

    // 불길: 가구 몇 개와 바닥 몇 군데에서 FIRE_MS 동안 탄다
    if (age < FIRE_MS) {
      const spots = [...inside.filter((item) => item.solid && item.kind !== "partition").slice(0, 6).map((item) => ({ x: item.x, y: item.y }))];
      for (let i = 0; i < 3; i += 1) spots.push({ x: room.x + room.w * (0.25 + 0.25 * i), y: room.y + room.h * (0.35 + 0.15 * (i % 2)) });
      const fires: Phaser.GameObjects.Sprite[] = [];
      for (const spot of spots) {
        const fire = scene.add.sprite(spot.x + jitter(10), spot.y + jitter(10), "fx_fire").setDepth(1.7).setScale(1.3 + Math.random() * 0.6);
        fire.play({ key: "fx-fire", startFrame: Math.floor(Math.random() * 3) });
        fires.push(fire);
        nodes.push(fire);
      }
      const left = FIRE_MS - age;
      timers.push(scene.time.delayedCall(Math.max(0, left - 2000), () => {
        scene.tweens.add({ targets: fires, alpha: 0, scale: 0.4, duration: 2000, onComplete: () => fires.forEach((fire) => fire.setVisible(false)) });
      }));
      // 빛: 방 전체가 주황빛으로 일렁인다
      const glow = scene.add.rectangle(room.x + room.w / 2, room.y + room.h / 2, room.w, room.h, 0xff7a1a, 0.16).setDepth(1.69).setBlendMode(Phaser.BlendModes.ADD);
      scene.tweens.add({ targets: glow, alpha: 0.06, duration: 260, yoyo: true, repeat: -1 });
      timers.push(scene.time.delayedCall(left, () => glow.setVisible(false)));
      nodes.push(glow);
    }

    // 연기: SMOKE_MS 동안 피어오른다
    if (age < SMOKE_MS) {
      const smokeUntil = scene.time.now + (SMOKE_MS - age);
      timers.push(scene.time.addEvent({
        delay: 280,
        loop: true,
        callback: () => {
          if (scene.time.now > smokeUntil) return;
          const x = room.x + 40 + Math.random() * (room.w - 80);
          const y = room.y + 60 + Math.random() * (room.h - 100);
          const puff = scene.add.image(x, y, "fx_smoke").setDepth(1.75).setAlpha(0.75).setScale(0.8);
          scene.tweens.add({ targets: puff, y: y - 70, scale: 2.2, alpha: 0, duration: 2600, onComplete: () => puff.destroy() });
        },
      }));
    }

    // 섬광: 방 가운데서 터져 방 전체로 번진다
    if (age < FLASH_MS) {
      const flash = scene.add.circle(room.x + room.w / 2, room.y + room.h / 2, 30, 0xffc46b, 0.95).setDepth(19).setBlendMode(Phaser.BlendModes.ADD);
      scene.tweens.add({
        targets: flash,
        scale: Math.max(room.w, room.h) / 40,
        alpha: 0,
        duration: 700,
        ease: "Cubic.easeOut",
        onComplete: () => flash.destroy(),
      });
      // 도트 폭발: 섬광·조명(LightFx)·불꽃보다 위, 시야 어둠(20) 아래. 층이 바뀌면 nodes 와 함께 지워진다
      const boom = scene.add.sprite(room.x + room.w / 2, room.y + room.h / 2, "fx_boom").setOrigin(BOOM.originX, BOOM.originY).setDepth(19.85);
      boom.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => boom.destroy());
      boom.play("fx-boom");
      nodes.push(boom);
    }

    return { key, nodes, timers };
  }

  private destroy(item: Drawn): void {
    for (const timer of item.timers) timer.remove(false);
    for (const node of item.nodes) {
      this.scene.tweens.killTweensOf(node);
      node.destroy();
    }
  }
}

function intersect(a: Wall, b: Wall): Wall | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const w = Math.min(a.x + a.w, b.x + b.w) - x;
  const h = Math.min(a.y + a.h, b.y + b.h) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}

function jitter(range: number): number {
  return (Math.random() - 0.5) * range * 2;
}
