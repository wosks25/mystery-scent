import { LANDMARKS, MAPS, isMapId } from "@mystery/shared";
import type { PlayerState } from "../schema/GameState";
import { displayName, result, type ActionResult, type RoomContext } from "./RoomContext";

export const NO_KILL_LIMIT_MS = 5 * 60 * 1000;
export const DEDUCTION_MS = 40 * 1000;
export const RESULT_MS = 10 * 1000;
/** 추리대 주변으로 인정하는 거리 */
export const GATHER_RADIUS = 220;

/** NPC+플레이어 합산 사망 승리 기준: 5인 이하 5명, 6~7인 6명, 8~10인 7명 */
export function killWinDeathsFor(playerCount: number): number {
  if (playerCount >= 8) return 7;
  return playerCount >= 6 ? 6 : 5;
}

/** NPC+플레이어 사망 수. 죽을 때마다 시체가 하나씩 남으므로 시체로 센다 (죽은 사람이 나가도 줄지 않는다). */
export function totalDeaths(ctx: RoomContext): number {
  return ctx.state.corpses.size;
}

function killerId(ctx: RoomContext): string | undefined {
  for (const [id, flag] of ctx.killers) if (flag) return id;
  return undefined;
}

export function finish(ctx: RoomContext, winner: "CITIZEN" | "KILLER", reason: string, now: number): void {
  const state = ctx.state;
  const id = killerId(ctx);
  const killer = id ? state.players.get(id) : undefined;
  state.phase = "RESULT";
  state.winner = winner;
  state.resultText = reason;
  state.killerName = killer ? `${displayName(killer)} (${killer.nickname})` : "(퇴장함)";
  state.phaseEndsAt = now + RESULT_MS;
  state.blackout = false;
  ctx.votes.clear();
  state.votesCast = 0;
  ctx.announcements.push(`[게임 종료] ${winner === "CITIZEN" ? "시민 승리" : "살인마 승리"} — ${reason} 살인마는 ${state.killerName}였습니다.`);
}

/** 이미 넣은 독이나 시간이 흐르는 폭탄·드라이아이스가 남아 있는지 (원격폭탄은 언제까지나 미룰 수 있으므로 빼고) */
function deathPending(ctx: RoomContext): boolean {
  return ctx.poisons.size > 0 || ctx.bombs.timeOwners.size > 0 || ctx.bombs.dryIce.length > 0;
}

/** 매 틱 승패 판정. RESULT 로 넘어가면 true. */
export function checkWin(ctx: RoomContext, now: number): boolean {
  const state = ctx.state;
  // 사망 수는 매 틱 공개 필드로 올린다: 안 보이는 곳의 살인도 전원 화면에 바로 반영
  const dead = state.phase === "LOBBY" ? 0 : totalDeaths(ctx);
  if (state.deathCount !== dead) state.deathCount = dead;
  if (state.phase !== "PLAYING" && state.phase !== "DEDUCTION") return false;
  const kId = killerId(ctx);
  if (!kId) return false; // 살인마 통보 전(시작 직후 3초)
  if (!state.players.has(kId)) {
    finish(ctx, "CITIZEN", "살인마가 게임을 떠났습니다.", now);
    return true;
  }
  // 살인마가 자기 폭탄에 휘말려 죽으면 시민 승리 (사망 수 달성보다 먼저 본다)
  if (state.players.get(kId)?.isAlive === false) {
    finish(ctx, "CITIZEN", "살인마가 자기가 설치한 폭탄에 휘말려 사망했습니다.", now);
    return true;
  }
  const deaths = totalDeaths(ctx);
  if (deaths >= state.killWinDeaths) {
    finish(ctx, "KILLER", `NPC와 플레이어 합산 ${deaths}명이 사망했습니다.`, now);
    return true;
  }
  const citizensAlive = [...state.players.values()].filter((p) => p.isAlive && p.sessionId !== kId).length;
  if (citizensAlive === 0) {
    finish(ctx, "KILLER", "살아남은 시민이 없습니다.", now);
    return true;
  }
  // 원작처럼: 시민 1명과 살인마만 남으면 살인마 승리 (3명 이상으로 시작한 판에서만)
  if (citizensAlive === 1 && ctx.startPlayers >= 3) {
    finish(ctx, "KILLER", "시민 1명과 살인마만 남았습니다.", now);
    return true;
  }
  if (state.phase === "PLAYING") {
    if (state.corpses.size > 0) state.phaseEndsAt = 0;
    else if (state.phaseEndsAt > 0 && now >= state.phaseEndsAt && !deathPending(ctx)) {
      finish(ctx, "CITIZEN", "살인마가 5분 안에 첫 살인을 하지 못했습니다.", now);
      return true;
    }
  }
  if (state.phase === "DEDUCTION") {
    if (now >= state.phaseEndsAt) resolveVotes(ctx, now);
    else settleVotes(ctx, now);
    return ctx.state.phase === "RESULT";
  }
  return false;
}

/**
 * 1층 추리대: NPC 사망이 방 설정 수(1~3) 이상이면 열린다.
 * 생존자 3명 이상(생존자가 3명 이하면 2명)이 추리대 주변에 모여야 소집된다. 한 게임에 단 1회.
 */
export function callDeduction(ctx: RoomContext, player: PlayerState, now: number): ActionResult {
  const state = ctx.state;
  if (state.phase !== "PLAYING") return result("게임 진행 중에만 추리를 시작할 수 있습니다.");
  if (!player.isAlive) return result("유령은 추리대를 쓸 수 없습니다.");
  if (state.deductionUsed) return result("이번 게임의 추리 기회는 이미 사용했습니다.");
  const markId = MAPS[isMapId(state.mapId) ? state.mapId : "MANSION"].deduction;
  const mark = LANDMARKS.find((item) => item.id === markId);
  const nearTable = (p: PlayerState) => Boolean(mark && p.floor === mark.floor && Math.hypot(mark.x - p.x, mark.y - p.y) <= GATHER_RADIUS);
  if (!nearTable(player)) return result(`${mark?.label ?? "추리대"}에 더 가까이 가야 합니다.`);
  // NPC와 플레이어 사망을 합쳐 센다: 플레이어만 노리는 살인마도 추리를 피할 수 없게
  const dead = totalDeaths(ctx);
  if (dead < state.deductionMinNpc) return result(`${state.deductionMinNpc}명 이상 사망해야 추리대가 열립니다. (NPC+플레이어 현재 ${dead}명)`);
  const alive = [...state.players.values()].filter((p) => p.isAlive);
  const need = alive.length > 3 ? 3 : 2;
  const gathered = alive.filter(nearTable).length;
  if (gathered < need) return result(`추리대 주변에 생존자 ${need}명 이상 모여야 합니다. (현재 ${gathered}명)`);
  state.phase = "DEDUCTION";
  state.phaseEndsAt = now + DEDUCTION_MS;
  state.deductionUsed = true;
  ctx.votes.clear();
  state.votesCast = 0;
  ctx.announcements.push(`${displayName(player)}님이 추리를 소집했습니다. 단 한 번의 기회! ${DEDUCTION_MS / 1000}초 안에 살인마를 지목하세요. (틀리거나 동점이면 살인마 승리)`);
  return result("추리를 소집했습니다.");
}

export function castVote(ctx: RoomContext, voter: PlayerState, targetId: unknown, now: number): ActionResult {
  const state = ctx.state;
  if (state.phase !== "DEDUCTION") return result("투표 시간이 아닙니다.");
  if (!voter.isAlive) return result("유령은 투표할 수 없습니다.");
  const target = typeof targetId === "string" ? state.players.get(targetId) : undefined;
  if (!target || !target.isAlive || target.sessionId === voter.sessionId) return result("살아 있는 다른 플레이어를 지목하세요.");
  ctx.votes.set(voter.sessionId, target.sessionId);
  settleVotes(ctx, now);
  return result(`${displayName(target)}을(를) 지목했습니다.`);
}

/** 나간 사람의 표와 나간 사람을 지목한 표를 지우고, 남은 전원이 투표했으면 바로 판정한다. */
function settleVotes(ctx: RoomContext, now: number): void {
  const state = ctx.state;
  const alive = new Set([...state.players.values()].filter((p) => p.isAlive).map((p) => p.sessionId));
  for (const [voter, target] of [...ctx.votes]) if (!alive.has(voter) || !alive.has(target)) ctx.votes.delete(voter);
  if (state.votesCast !== ctx.votes.size) state.votesCast = ctx.votes.size;
  if (alive.size > 0 && ctx.votes.size >= alive.size) resolveVotes(ctx, now);
}

/** 단판 판정: 최다 득표자가 살인마면 시민 승리, 오추리·동점·무투표는 즉시 살인마 승리 */
export function resolveVotes(ctx: RoomContext, now: number): void {
  const state = ctx.state;
  const tally = new Map<string, number>();
  for (const target of ctx.votes.values()) tally.set(target, (tally.get(target) ?? 0) + 1);
  const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1]);
  if (ranked.length === 0) {
    finish(ctx, "KILLER", "아무도 지목하지 않아 추리에 실패했습니다.", now);
    return;
  }
  if (ranked[1] && ranked[1][1] === ranked[0][1]) {
    finish(ctx, "KILLER", "동점 투표로 추리에 실패했습니다.", now);
    return;
  }
  const accused = state.players.get(ranked[0][0]);
  const name = accused ? displayName(accused) : "지목된 사람";
  if (ctx.killers.get(ranked[0][0]) === true) finish(ctx, "CITIZEN", `추리 성공! ${name}이(가) 살인마였습니다.`, now);
  else finish(ctx, "KILLER", `오추리! ${name}은(는) 살인마가 아니었습니다.`, now);
}
