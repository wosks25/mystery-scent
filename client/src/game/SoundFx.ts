import { DOORS, type FloorId, type SoundMessage } from "@mystery/shared";
import type Phaser from "phaser";

/** 효과음 (client/public/assets/sfx_<이름>.wav). 합성음은 tools/gen_sounds.py, 녹음 소리(총성·피)는 tools/import_sfx.py */
export const SFX = ["step1", "step2", "door_open", "door_close", "gunshot", "explosion", "scream", "blood", "elevator"] as const;
type SfxKey = (typeof SFX)[number];

const MUTE_KEY = "mystery-scent:muted";
/** 이 거리 밖의 발소리·문소리는 들리지 않는다 (시야 반경과 비슷) */
const HEAR_RADIUS = 420;
/** 이만큼 걸을 때마다 발소리 한 번 */
const STRIDE = 52;

export function loadSfx(load: Phaser.Loader.LoaderPlugin): void {
  for (const key of SFX) load.audio(`sfx_${key}`, `assets/sfx_${key}.wav`);
}

export function isMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // 저장소를 못 쓰면 이번 접속에만 적용
  }
}

/**
 * 게임 효과음. 발소리·문소리는 내 위치에서 멀수록 작게, 총성·폭발·비명은 다른 층이면 작게 들린다.
 * 소리는 화면에 보이는 정보만으로 낸다 (서버가 보내지 않은 위치는 알 수 없다).
 */
export class SoundFx {
  private walked = new Map<string, { x: number; y: number; dist: number; foot: number }>();
  private doorFloor: FloorId | null = null;
  private openDoors = new Set<string>();
  private lastPlay = new Map<string, number>();

  constructor(private scene: Phaser.Scene) {
    scene.sound.mute = isMuted();
  }

  setMuted(muted: boolean): void {
    this.scene.sound.mute = muted;
    saveMuted(muted);
  }

  private play(key: SfxKey, volume: number, rate = 1): void {
    if (volume <= 0.02 || !this.scene.cache.audio.exists(`sfx_${key}`)) return;
    // 같은 소리가 한 순간에 겹쳐 터지지 않게 (여러 문이 동시에 열릴 때 등)
    const now = performance.now();
    if (now - (this.lastPlay.get(key) ?? 0) < 40) return;
    this.lastPlay.set(key, now);
    this.scene.sound.play(`sfx_${key}`, { volume: Math.min(1, volume), rate });
  }

  /** 서버가 보낸 총성·폭발·비명·엘리베이터 */
  onNetSound(message: SoundMessage): void {
    const far = message.sameFloor ? 1 : 0.35;
    if (message.kind === "GUNSHOT") this.play("gunshot", 0.85 * far);
    else if (message.kind === "EXPLOSION") this.play("explosion", 1 * far);
    else if (message.kind === "SCREAM") {
      // 칼·둔기 살인: 피 튀는 소리 직후 비명
      this.play("blood", 0.8 * far, 0.95 + Math.random() * 0.1);
      this.scene.time.delayedCall(160, () => this.play("scream", 0.7 * far, 0.94 + Math.random() * 0.12));
    }
    else this.play("elevator", 0.5);
  }

  /**
   * 걷는 사람(나 포함)의 발소리. 매 상태마다 보이는 사람의 위치를 넘긴다.
   * 유령·은신 중인 사람은 발소리가 나지 않는다(silent).
   */
  steps(id: string, x: number, y: number, listenerX: number, listenerY: number, silent: boolean): void {
    const prev = this.walked.get(id);
    if (!prev) {
      this.walked.set(id, { x, y, dist: 0, foot: 0 });
      return;
    }
    const moved = Math.hypot(x - prev.x, y - prev.y);
    prev.x = x;
    prev.y = y;
    // 순간이동(계단·warp)은 걸음으로 치지 않는다
    if (moved > 120 || silent) return;
    prev.dist += moved;
    if (prev.dist < STRIDE) return;
    prev.dist = 0;
    prev.foot ^= 1;
    const d = Math.hypot(x - listenerX, y - listenerY);
    const volume = id === "me" ? 0.32 : 0.32 * Math.max(0, 1 - d / HEAR_RADIUS);
    this.play(prev.foot ? "step1" : "step2", volume, 0.92 + Math.random() * 0.16);
  }

  /** 화면에서 사라진 사람은 걸음 기록을 지운다 */
  forget(ids: Set<string>): void {
    for (const id of this.walked.keys()) if (id !== "me" && !ids.has(id)) this.walked.delete(id);
  }

  /** 내 층 문이 열리고 닫힐 때. 층을 옮긴 직후 한 번은 소리 없이 기준만 잡는다. */
  doors(floor: FloorId, open: Set<string>, listenerX: number, listenerY: number): void {
    const mine = new Set([...open].filter((id) => id.startsWith(`door:${floor}:`)));
    if (this.doorFloor !== floor) {
      this.doorFloor = floor;
      this.openDoors = mine;
      return;
    }
    for (const def of DOORS) {
      if (def.floor !== floor) continue;
      const was = this.openDoors.has(def.id);
      const now = mine.has(def.id);
      if (was === now) continue;
      const cx = def.closed.x + def.closed.w / 2;
      const cy = def.closed.y + def.closed.h / 2;
      const volume = 0.45 * Math.max(0, 1 - Math.hypot(cx - listenerX, cy - listenerY) / HEAR_RADIUS);
      this.play(now ? "door_open" : "door_close", volume, 0.95 + Math.random() * 0.1);
    }
    this.openDoors = mine;
  }
}
