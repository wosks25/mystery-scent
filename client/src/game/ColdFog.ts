import { BLAST_RADIUS, walledRoomAt, type ColdView, type FloorId } from "@mystery/shared";
import Phaser from "phaser";

/**
 * 드라이아이스가 터진 자리에 바닥으로 낮게 깔리는 옅은 냉기 안개. 모두에게 공개된 정보다 (서버 GameState.colds).
 * 방 안이면 그 방 전체, 복도·야외면 폭발 반경만큼. 90초에 걸쳐 옅어진다.
 * - 고급: 천천히 퍼지는 흰 안개 파티클 + 옅은 막
 * - 가볍게: 옅은 막만 (파티클 없음)
 * 시야 막(depth 20) 아래라 내 시야 안에서만 보인다.
 */
export const COLD_FOG_MS = 90_000;
const DEPTH = 4.4;

interface Fog {
  area: Phaser.Geom.Rectangle | Phaser.Geom.Circle;
  sheet: Phaser.GameObjects.Graphics;
  mist?: Phaser.GameObjects.Particles.ParticleEmitter;
  at: number;
}

export class ColdFog {
  private fogs = new Map<string, Fog>();
  private enabled = true;

  constructor(private readonly scene: Phaser.Scene) {}

  setEnabled(on: boolean): void {
    if (this.enabled === on) return;
    this.enabled = on;
    // 파티클 유무가 바뀌므로 다시 만든다
    this.clear();
  }

  /** 매 상태 갱신: 지금 보이는 층의 냉기만 유지하고 시간에 따라 옅게 한다 */
  sync(colds: ColdView[], floor: FloorId, now: number): void {
    const keep = new Set<string>();
    for (const cold of colds) {
      const age = now - cold.at;
      if (cold.floor !== floor || age < 0 || age > COLD_FOG_MS) continue;
      keep.add(cold.id);
      let fog = this.fogs.get(cold.id);
      if (!fog) {
        fog = this.create(cold);
        this.fogs.set(cold.id, fog);
      }
      const left = 1 - age / COLD_FOG_MS;
      fog.sheet.setAlpha(left);
      if (fog.mist) fog.mist.frequency = 70 + (1 - left) * 500;
    }
    for (const [id, fog] of this.fogs) {
      if (keep.has(id)) continue;
      this.destroyFog(fog);
      this.fogs.delete(id);
    }
  }

  clear(): void {
    for (const fog of this.fogs.values()) this.destroyFog(fog);
    this.fogs.clear();
  }

  private create(cold: ColdView): Fog {
    const room = walledRoomAt(cold.floor, cold.x, cold.y);
    const area = room
      ? new Phaser.Geom.Rectangle(room.x + 6, room.y + 6, room.w - 12, room.h - 12)
      : new Phaser.Geom.Circle(cold.x, cold.y, BLAST_RADIUS);
    const sheet = this.scene.add.graphics().setDepth(DEPTH - 0.01);
    sheet.fillStyle(0xdbeafe, 0.16);
    if (area instanceof Phaser.Geom.Rectangle) sheet.fillRect(area.x, area.y, area.width, area.height);
    else sheet.fillCircle(area.x, area.y, area.radius);
    let mist: Phaser.GameObjects.Particles.ParticleEmitter | undefined;
    if (this.enabled && this.scene.textures.exists("fx_dot")) {
      mist = this.scene.add.particles(0, 0, "fx_dot", {
        frequency: 70,
        quantity: 2,
        lifespan: { min: 3500, max: 5500 },
        speed: { min: 3, max: 10 },
        scale: { start: 8, end: 14 },
        alpha: { start: 0.1, end: 0 },
        tint: [0xf0f9ff, 0xdbeafe],
        emitZone: { type: "random", source: area },
      }).setDepth(DEPTH);
    }
    return { area, sheet, mist, at: cold.at };
  }

  private destroyFog(fog: Fog): void {
    fog.sheet.destroy();
    fog.mist?.destroy();
  }
}
