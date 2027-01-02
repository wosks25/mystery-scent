import { DOORS, type FloorId, type SoundMessage } from "@mystery/shared";
import type Phaser from "phaser";

/**
 * 효과음 (client/public/assets/sfx_<파일>.wav).
 * 소리 하나(그룹)에 파일이 여러 개면 날 때마다 무작위로 고른다.
 * 모두 tools/gen_sounds.py 로 합성한다.
 */
export const SFX_GROUPS = {
  step: ["footstep_01", "footstep_02", "footstep_03"],
  door: ["door_wood_01", "door_wood_02"],
  doorClose: ["door_wood_03", "door_wood_04"],
  gunshot: ["gun_shot_01", "gun_shot_03"],
  explosion: ["explosion_bomb"],
  screamFemale: ["scream_female"],
  screamMale: ["scream_male"],
  pickup: ["item_pickup"],
  result: ["investigate_result"],
  water: ["water_wash"],
  empty: ["gun_empty_click"],
  blood: ["blood"],
  elevator: ["elevator"],
} as const;
type SfxKey = keyof typeof SFX_GROUPS;
export const SFX: readonly string[] = Object.values(SFX_GROUPS).flat();

/** 소리 종류별 음량 배율 */
const VOL = { step: 0.35, door: 0.65, gunshot: 0.9, explosion: 0.9, scream: 0.85, item: 0.7, empty: 0.9 } as const;

const MUTE_KEY = "mystery-scent:muted";
const VOLUME_KEY = "mystery-scent:volume";
/** 이 거리 밖의 발소리·문소리는 들리지 않는다 (시야 반경과 비슷) */
const HEAR_RADIUS = 420;
/** 이만큼 걸을 때마다 발소리 한 번 */
const STRIDE = 52;

export function loadSfx(load: Phaser.Loader.LoaderPlugin): void {
  for (const name of SFX) load.audio(`sfx_${name}`, `assets/sfx_${name}.wav`);
}

export function isMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

/** 전체 음량 0~1 (기본 0.8). 이 브라우저에 저장된다. */
export function loadVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    const value = raw === null ? 0.8 : Number(raw);
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0.8;
  } catch {
    return 0.8;
  }
}

export function saveVolume(volume: number): void {
  try {
    localStorage.setItem(VOLUME_KEY, String(volume));
  } catch {
    // 저장소를 못 쓰면 이번 접속에만 적용
  }
}

const STEP_VOLUME_KEY = "mystery-scent:stepVolume";

/** 발소리 음량 배율 0~1 (기본 1). 전체 음량과 따로 줄일 수 있다. */
export function loadStepVolume(): number {
  try {
    const raw = localStorage.getItem(STEP_VOLUME_KEY);
    const value = raw === null ? 1 : Number(raw);
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1;
  } catch {
    return 1;
  }
}

export function saveStepVolume(volume: number): void {
  try {
    localStorage.setItem(STEP_VOLUME_KEY, String(volume));
  } catch {
    // 저장소를 못 쓰면 이번 접속에만 적용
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
  private stepVolume = loadStepVolume();

  constructor(private scene: Phaser.Scene) {
    scene.sound.mute = isMuted();
    scene.sound.volume = loadVolume();
  }

  setMuted(muted: boolean): void {
    this.scene.sound.mute = muted;
    saveMuted(muted);
  }

  /** 발소리만 따로 (0~1) */
  setStepVolume(volume: number): void {
    this.stepVolume = volume;
    saveStepVolume(volume);
  }

  /** 전체 음량 (0~1) */
  setVolume(volume: number): void {
    this.scene.sound.volume = volume;
    saveVolume(volume);
  }

  private play(key: SfxKey, volume: number, rate = 1): void {
    const files = SFX_GROUPS[key].filter((name) => this.scene.cache.audio.exists(`sfx_${name}`));
    if (volume <= 0.02 || files.length === 0) return;
    // 같은 소리가 한 순간에 겹쳐 터지지 않게 (여러 문이 동시에 열릴 때 등)
    const now = performance.now();
    if (now - (this.lastPlay.get(key) ?? 0) < 40) return;
    this.lastPlay.set(key, now);
    const file = files[Math.floor(Math.random() * files.length)];
    this.scene.sound.play(`sfx_${file}`, { volume: Math.min(1, volume), rate });
  }

  /** 서버가 보낸 총성·폭발·비명·엘리베이터 */
  onNetSound(message: SoundMessage): void {
    const far = message.sameFloor ? 1 : 0.35;
    // 총성·폭발도 비명처럼 어느 층·어디에 있든 모두에게 같은 크기로 들린다.
    if (message.kind === "GUNSHOT") this.play("gunshot", VOL.gunshot);
    else if (message.kind === "EXPLOSION") this.play("explosion", VOL.explosion);
    else if (message.kind === "SCREAM") {
      // 칼·둔기 살인: 피 튀는 소리 직후 비명. 비명은 어느 층·어디에 있든 모두에게 크게 들린다.
      this.play("blood", 0.8 * far, 0.95 + Math.random() * 0.1);
      this.scene.time.delayedCall(160, () => this.play(message.female ? "screamFemale" : "screamMale", VOL.scream, 0.94 + Math.random() * 0.12));
    }
    else this.play("elevator", 0.5);
  }

  /** 나에게만 들리는 소리: 파밍 성공·조사 결과·물소리·빈 총 */
  onCue(cue: "PICKUP" | "RESULT" | "WATER" | "EMPTY"): void {
    if (cue === "PICKUP") this.play("pickup", VOL.item);
    else if (cue === "RESULT") this.play("result", VOL.item);
    else if (cue === "WATER") this.play("water", VOL.item);
    else this.play("empty", VOL.empty);
  }

  /**
   * 걷는 사람(나 포함)의 발소리. 매 상태마다 보이는 사람의 위치를 넘긴다.
   * 유령·은신 중인 사람은 발소리가 나지 않는다(silent).
   */
  steps(id: string, x: number, y: number, listenerX: number, listenerY: number, silent: boolean, loud = false): void {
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
    // 전력 질주 중인 사람은 발소리가 두 배 멀리, 더 크게 들린다 (학생 Q)
    const radius = loud ? HEAR_RADIUS * 2 : HEAR_RADIUS;
    const base = loud ? Math.min(1, VOL.step * 2) : VOL.step;
    const volume = (id === "me" ? base : base * Math.max(0, 1 - d / radius)) * this.stepVolume;
    // 왼발·오른발은 음높이를 살짝 다르게 한다
    this.play("step", volume, (prev.foot ? 1 : 0.9) * (0.96 + Math.random() * 0.08));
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
      const volume = VOL.door * Math.max(0, 1 - Math.hypot(cx - listenerX, cy - listenerY) / HEAR_RADIUS);
      // 열림: 손잡이 딸깍 + 스침 / 닫힘: 문짝 툭 + 걸쇠 딸깍
      this.play(now ? "door" : "doorClose", volume, 0.96 + Math.random() * 0.08);
    }
    this.openDoors = mine;
  }
}
