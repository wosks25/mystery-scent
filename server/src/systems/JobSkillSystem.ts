import { FLOOR_LABEL, SPRINT_COOLDOWN_MS, SPRINT_MS, type FloorId } from "@mystery/shared";
import type { PlayerState } from "../schema/GameState";
import { clueFor } from "./CorpseSystem";
import { remoteFuse } from "./MechanicSystem";
import { result, type ActionResult, type RoomContext } from "./RoomContext";

/**
 * 직업 Q 능력 한 곳에서 나눠 보낸다.
 * - 정비공: 원격 퓨즈 (6분)
 * - 학생: 전력 질주 3초간 이동 +25% (45초), 쓰는 동안 발소리가 크게 들린다
 * - 기자: 긴급 속보 — 가장 최근 시체가 있는 층을 모두에게 알림 (판당 1번)
 */
export interface JobSkillState {
  readyAt: Map<string, number>;
  newsUsed: Set<string>;
}

export function useJobSkill(ctx: RoomContext, skill: JobSkillState, player: PlayerState, now: number): ActionResult {
  if (!player.isAlive || ctx.state.phase !== "PLAYING") return result("지금은 쓸 수 없습니다.");
  if (!player.profileReady) return result("직업이 정해진 뒤에 쓸 수 있습니다.");
  if (player.job === "MECHANIC") return remoteFuse(ctx, player, skill.readyAt, now);
  if (player.job === "STUDENT") return sprint(ctx, skill, player, now);
  if (player.job === "REPORTER") return breakingNews(ctx, skill, player);
  return result("이 직업은 Q 능력이 없습니다.");
}

function sprint(ctx: RoomContext, skill: JobSkillState, player: PlayerState, now: number): ActionResult {
  const until = skill.readyAt.get(player.sessionId) ?? 0;
  if (now < until) return result(`전력 질주는 ${Math.ceil((until - now) / 1000)}초 뒤에 다시 쓸 수 있습니다.`);
  const next = now + SPRINT_COOLDOWN_MS;
  skill.readyAt.set(player.sessionId, next);
  ctx.sprintUntil.set(player.sessionId, now + SPRINT_MS);
  player.sprinting = true;
  return result("전력 질주! 3초 동안 빨라지지만 발소리가 크게 납니다.", [
    { to: player.sessionId, type: "sprint", payload: { ms: SPRINT_MS } },
    { to: player.sessionId, type: "jobSkillCooldown", payload: { until: next } },
  ]);
}

function breakingNews(ctx: RoomContext, skill: JobSkillState, player: PlayerState): ActionResult {
  if (skill.newsUsed.has(player.sessionId)) return result("긴급 속보는 한 판에 한 번만 낼 수 있습니다.");
  let latest: { floor: string; at: number } | null = null;
  for (const corpse of ctx.state.corpses.values()) {
    const at = clueFor(corpse.id)?.diedAt ?? 0;
    if (!latest || at > latest.at) latest = { floor: corpse.floor, at };
  }
  if (!latest) return result("아직 보도할 사건이 없습니다. (시체가 생기면 쓸 수 있습니다)");
  skill.newsUsed.add(player.sessionId);
  const floor = FLOOR_LABEL[latest.floor as FloorId] ?? latest.floor;
  ctx.announcements.push(`📰 긴급 속보: 가장 최근 사건은 ${floor}에서 일어났습니다!`);
  return result(`긴급 속보를 냈습니다: ${floor}. (한 판에 한 번)`, [
    { to: player.sessionId, type: "jobSkillCooldown", payload: { until: -1 } },
  ]);
}

/** 매 틱: 질주가 끝난 사람 정리 */
export function stepSprint(ctx: RoomContext, now: number): void {
  for (const [id, until] of ctx.sprintUntil) {
    if (until > now) continue;
    ctx.sprintUntil.delete(id);
    const p = ctx.state.players.get(id);
    if (p) p.sprinting = false;
  }
}

export function isSprinting(ctx: RoomContext, id: string, now: number): boolean {
  return (ctx.sprintUntil.get(id) ?? 0) > now;
}
