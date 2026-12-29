import { INTERACT_RADIUS, hasLineOfSight, type FloorId } from "@mystery/shared";
import type { PlayerState } from "../schema/GameState";
import { sightBlockers } from "./DoorSystem";
import { displayName, result, type ActionResult, type RoomContext } from "./RoomContext";

/**
 * NPC 목격 기록: NPC는 시야(벽·문에 가려짐) 안에서 지나간 플레이어를 기억하고,
 * 말을 걸면 최근에 본 사람을 알려준다. 순찰 NPC는 넓게(260px) 최근 3명까지,
 * 한자리에 있는 NPC는 짧게(180px) 최근 2명까지 말한다. 은신 중인 살인마와 유령은 보이지 않는다.
 */
export const WITNESS_RANGE = 260;
export const FIXED_WITNESS_RANGE = 180;
/** 기억은 5분까지 (기자만 5분 전까지 들을 수 있고, 다른 사람은 3분 전까지) */
export const WITNESS_KEEP_MS = 300_000;
const NORMAL_RECALL_MS = 180_000;
const STEP_MS = 400;
/** 말을 걸 수 있는 거리 */
export const TALK_RANGE = INTERACT_RADIUS + 24;

/** npcId → (sessionId → 마지막으로 본 시각) */
export type WitnessLog = Map<string, Map<string, number>>;

export function stepWitness(ctx: RoomContext, log: WitnessLog, now: number, lastAt: { value: number }): void {
  if (now - lastAt.value < STEP_MS) return;
  lastAt.value = now;
  if (ctx.state.phase !== "PLAYING" && ctx.state.phase !== "DEDUCTION") return;
  for (const [npcId, npc] of ctx.state.npcs) {
    if (!npc.isAlive) continue;
    const range = npc.patrol ? WITNESS_RANGE : FIXED_WITNESS_RANGE;
    let seen = log.get(npcId);
    for (const p of ctx.state.players.values()) {
      if (!p.isAlive || p.floor !== npc.floor) continue;
      if ((ctx.stealthUntil.get(p.sessionId) ?? 0) > now) continue;
      if (Math.hypot(p.x - npc.x, p.y - npc.y) > range) continue;
      if (!hasLineOfSight(npc.floor as FloorId, npc.x, npc.y, p.x, p.y, sightBlockers(ctx.state, npc.floor))) continue;
      if (!seen) log.set(npcId, (seen = new Map()));
      seen.set(p.sessionId, now);
    }
    if (seen) for (const [id, at] of seen) if (now - at > WITNESS_KEEP_MS) seen.delete(id);
  }
}

function ago(ms: number): string {
  const sec = Math.round(ms / 1000);
  if (sec < 20) return "방금";
  if (sec < 60) return `${sec}초 전`;
  return `약 ${Math.round(sec / 60)}분 전`;
}

/** NPC에게 말 걸기: 최근 3분 안에 본 사람(나 제외), 순찰 NPC 3명 · 고정 NPC 2명. 기자는 순찰 NPC에게서 최근 5분·5명 */
export function talkToNpc(ctx: RoomContext, log: WitnessLog, player: PlayerState, npcId: unknown, now: number): ActionResult {
  if (!player.isAlive) return result("유령의 목소리는 들리지 않습니다.");
  if (ctx.state.phase !== "PLAYING" && ctx.state.phase !== "DEDUCTION") return result("게임 중에만 말을 걸 수 있습니다.");
  const npc = typeof npcId === "string" ? ctx.state.npcs.get(npcId) : undefined;
  if (!npc || !npc.isAlive) return result("말을 걸 사람이 없습니다.");
  if (npc.floor !== player.floor || Math.hypot(npc.x - player.x, npc.y - player.y) > TALK_RANGE) {
    return result(`${npc.name}에게 더 가까이 가야 합니다.`);
  }
  const reporter = npc.patrol && player.profileReady && player.job === "REPORTER";
  const recall = reporter ? WITNESS_KEEP_MS : NORMAL_RECALL_MS;
  const seen = [...(log.get(npc.id) ?? new Map<string, number>()).entries()]
    .filter(([id, at]) => id !== player.sessionId && now - at <= recall)
    .sort((a, b) => b[1] - a[1])
    .slice(0, reporter ? 5 : npc.patrol ? 3 : 2)
    .map(([id, at]) => {
      const p = ctx.state.players.get(id);
      return p ? `${displayName(p)}(${ago(now - at)})` : null;
    })
    .filter((line): line is string => line !== null);
  if (seen.length === 0) {
    return result(npc.patrol ? `${npc.name}: "순찰 도는 동안 지나간 사람은 못 봤어요."` : `${npc.name}: "요 몇 분 동안 이 근처엔 아무도 안 왔어요."`);
  }
  return result(npc.patrol
    ? `${npc.name}: "최근에 이 앞을 지나간 사람은 ${seen.join(", ")}이에요."`
    : `${npc.name}: "아까 ${seen.join(", ")}이(가) 이 앞을 지나갔어요."`);
}
