import { BASE_SPEED, PLAYER_RADIUS, STUDENT_SPEED_BONUS, moveBody, type FloorId, type Wall } from "@mystery/shared";

/**
 * 플레이어 이동: 클라이언트가 예측한 위치를 받아 서버가 검증한다.
 *
 * - 이동 거리는 "이동 예산"(속도 x 경과 시간) 안으로 자른다 → 속도 조작 불가
 * - 8px 단위로 끊어서 벽·닫힌 문 충돌을 서버 규칙(moveBody)으로 다시 계산한다 → 벽 통과 불가
 * - 서버가 위치를 강제로 옮길 때(스폰·계단·엘리베이터)는 warp 번호를 올린다.
 *   예전 warp 번호가 붙은 위치는 무시해서, 순간이동 직후 옛 위치로 끌려가지 않게 한다.
 */

/** 받아들이는 속도 여유 (네트워크 흔들림으로 메시지가 몰려 와도 거부하지 않도록) */
const SPEED_SLACK = 1.35;
/** 이동 예산 최대치(초). 네트워크가 1초쯤 막혔다 풀려도 따라잡을 수 있게 하되, 멀리 순간이동은 막는다. */
const MAX_BUDGET_SEC = 1.2;
/** 벽·문·가구에 막혀 클라이언트 위치와 이만큼 넘게 벌어지면 되돌림(warp)을 보낸다. */
const CORRECTION_PX = 64;
/** 충돌 검사 단위 거리(px) — 벽 두께보다 작아야 한다 */
const SUB_STEP_PX = 8;

export interface MoveBudget {
  px: number;
  at: number;
}

interface Mover {
  sessionId: string;
  floor: string;
  x: number;
  y: number;
  job: string;
  profileReady: boolean;
  warp: number;
}

export function playerSpeed(player: { job: string; profileReady: boolean }): number {
  return player.profileReady && player.job === "STUDENT" ? BASE_SPEED * STUDENT_SPEED_BONUS : BASE_SPEED;
}

/** 서버가 플레이어를 강제로 옮긴다 (스폰·계단·엘리베이터 도착). */
export function warpPlayer(player: { floor: string; x: number; y: number; warp: number }, floor: string, x: number, y: number): void {
  player.floor = floor;
  player.x = x;
  player.y = y;
  player.warp += 1;
}

export function applyClientPosition(args: {
  player: Mover;
  msg: unknown;
  now: number;
  budgets: Map<string, MoveBudget>;
  riding: boolean;
  allowKillerRoom: boolean;
  blockers: Wall[];
  /** 학생 전력 질주 등 속도 배율 */
  boost?: number;
}): void {
  const { player, now, budgets } = args;
  const msg = args.msg as { x?: unknown; y?: unknown; floor?: unknown; warp?: unknown } | null;
  if (!msg || args.riding) return;
  if (msg.warp !== player.warp || msg.floor !== player.floor) return;
  const tx = msg.x;
  const ty = msg.y;
  if (typeof tx !== "number" || typeof ty !== "number" || !Number.isFinite(tx) || !Number.isFinite(ty)) return;

  const speed = playerSpeed(player) * (args.boost ?? 1);
  const budget = budgets.get(player.sessionId) ?? { px: speed * 0.1, at: now };
  const elapsed = Math.max(0, now - budget.at) / 1000;
  budget.px = Math.min(budget.px + speed * SPEED_SLACK * elapsed, speed * MAX_BUDGET_SEC);
  budget.at = now;
  budgets.set(player.sessionId, budget);

  let dx = tx - player.x;
  let dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.01) return;
  const allowed = Math.min(dist, budget.px);
  dx = (dx / dist) * allowed;
  dy = (dy / dist) * allowed;
  budget.px -= allowed;

  const steps = Math.max(1, Math.ceil(allowed / SUB_STEP_PX));
  const startX = player.x;
  const startY = player.y;
  let x = startX;
  let y = startY;
  for (let i = 0; i < steps; i += 1) {
    const next = moveBody(player.floor as FloorId, x, y, dx / steps, dy / steps, PLAYER_RADIUS, args.allowKillerRoom, args.blockers);
    x = next.x;
    y = next.y;
  }
  player.x = x;
  player.y = y;

  // 되돌림은 "막혀서" 크게 벌어졌을 때만. 예산 부족(네트워크 지연으로 몰려 온 경우)은
  // 다음 메시지에서 따라잡으므로 되돌리지 않는다 → 화면이 뒤로 끌려가지 않는다.
  const blockedHard = Math.hypot(x - startX, y - startY) < allowed * 0.5;
  if (blockedHard && Math.hypot(tx - x, ty - y) > CORRECTION_PX) player.warp += 1;
}
