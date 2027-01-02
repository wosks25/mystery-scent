import { isStealthed } from "./KillerSkillSystem";
import { BLACKOUT_VISION_RADIUS, VISION_RADIUS, type FootprintMessage } from "@mystery/shared";
import type { PlayerState } from "../schema/GameState";
import { eyeOf } from "./VisionSystem";
import type { RoomContext } from "./RoomContext";

/**
 * 발자국: 피(빨강) > 흙(갈색) > 젖은 옷(물자국) 순으로, 그런 사람이 걸은 자리에 발자국이 남는다.
 * 서버가 기록하고, 0.2초마다 각자 시야 안의 발자국만 보낸다.
 * 보통은 1.5초만 보이고, 감식반은 90초까지 본다.
 */
const STEP_PX = 34;
const KEEP_MS = 90_000;
const MAX_PRINTS = 700;
const SEND_MS = 200;
/** 걸음 가운데에서 왼발·오른발까지 (px) */
const FOOT_PX = 4;
export const PRINT_LIFE_MS = { normal: 1_500, forensic: 90_000 };

type Kind = 0 | 1 | 2; // 0 피 · 1 흙 · 2 물

interface Print {
  floor: string;
  x: number;
  y: number;
  kind: Kind;
  angle: number;
  at: number;
}

export interface FootprintLog {
  prints: Print[];
  last: Map<string, { floor: string; x: number; y: number; foot: 1 | -1 }>;
  sentAt: number;
}

export function createFootprintLog(): FootprintLog {
  return { prints: [], last: new Map(), sentAt: 0 };
}

function kindOf(p: PlayerState): Kind | null {
  if (p.hasBlood) return 0;
  if (p.hasMud) return 1;
  if (p.isWet) return 2;
  return null;
}

/** 매 틱: 발자국 기록 + 몸에 묻은 피를 남에게 보이는 필드에 맞춘다 */
export function stepFootprints(ctx: RoomContext, log: FootprintLog, now: number): void {
  const playing = ctx.state.phase === "PLAYING" || ctx.state.phase === "DEDUCTION";
  for (const p of ctx.state.players.values()) {
    const bloody = playing && p.isAlive && p.hasBlood;
    if (p.bloody !== bloody) p.bloody = bloody;
    const last = log.last.get(p.sessionId);
    if (!playing || !p.isAlive) {
      log.last.delete(p.sessionId);
      continue;
    }
    if (!last || last.floor !== p.floor) {
      log.last.set(p.sessionId, { floor: p.floor, x: p.x, y: p.y, foot: 1 });
      continue;
    }
    const dx = p.x - last.x;
    const dy = p.y - last.y;
    const dist = Math.hypot(dx, dy);
    if (dist < STEP_PX) continue;
    const foot = last.foot === 1 ? -1 : 1;
    log.last.set(p.sessionId, { floor: p.floor, x: p.x, y: p.y, foot });
    if (dist > STEP_PX * 6) continue; // 순간이동(계단·워프)은 발자국 없음
    const kind = kindOf(p);
    if (kind === null) continue;
    // 은신 중인 살인마는 발자국도 남기지 않는다 (자동문·문소리·묻은 피는 그대로)
    if (isStealthed(ctx, p.sessionId, now)) continue;
    const x = Math.round(p.x - (dy / dist) * FOOT_PX * foot);
    const y = Math.round(p.y + 12 + (dx / dist) * FOOT_PX * foot);
    log.prints.push({ floor: p.floor, x, y, kind, angle: Math.round((Math.atan2(dy, dx) * 180) / Math.PI), at: now });
  }
  while (log.prints.length > MAX_PRINTS || (log.prints[0] && now - log.prints[0].at > KEEP_MS)) log.prints.shift();
}

/** 0.2초마다: 각자 시야 반경 안, 볼 수 있는 시간 안의 발자국 */
export function footprintsToSend(ctx: RoomContext, log: FootprintLog, now: number): Array<{ to: string; payload: FootprintMessage }> {
  if (now - log.sentAt < SEND_MS) return [];
  log.sentAt = now;
  if (ctx.state.phase !== "PLAYING" && ctx.state.phase !== "DEDUCTION") return [];
  const out: Array<{ to: string; payload: FootprintMessage }> = [];
  for (const viewer of ctx.state.players.values()) {
    const eye = eyeOf(ctx, viewer, now);
    const forensic = viewer.job === "FORENSIC";
    const range = viewer.isAlive ? Math.max(eye.radius, BLACKOUT_VISION_RADIUS) + 40 : VISION_RADIUS * 3;
    const prints: FootprintMessage["prints"] = [];
    for (const pr of log.prints) {
      if (pr.floor !== eye.floor) continue;
      const age = now - pr.at;
      const life = forensic ? PRINT_LIFE_MS.forensic : PRINT_LIFE_MS.normal;
      if (age > life) continue;
      if (Math.hypot(pr.x - eye.x, pr.y - eye.y) > range) continue;
      prints.push([pr.x, pr.y, pr.kind, pr.angle, Math.round((age / life) * 100)]);
    }
    out.push({ to: viewer.sessionId, payload: { prints } });
  }
  return out;
}
