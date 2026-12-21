import { BASE_SPEED, PLAYER_RADIUS, STUDENT_SPEED_BONUS, moveBody, type FloorId, type Wall } from "@mystery/shared";

export interface Axis {
  x: number;
  y: number;
}

export function sanitizeAxis(x: unknown, y: unknown): Axis {
  const nx = typeof x === "number" && Number.isFinite(x) ? x : 0;
  const ny = typeof y === "number" && Number.isFinite(y) ? y : 0;
  const len = Math.hypot(nx, ny);
  if (len > 1) return { x: nx / len, y: ny / len };
  return { x: nx, y: ny };
}

export function integrate(
  player: { x: number; y: number; floor: string; job: string; profileReady: boolean },
  axis: Axis,
  dt: number,
  allowKillerRoom: boolean,
  blockers: Wall[] = [],
): void {
  const speed = player.profileReady && player.job === "STUDENT"
    ? BASE_SPEED * STUDENT_SPEED_BONUS
    : BASE_SPEED;
  const next = moveBody(
    player.floor as FloorId,
    player.x,
    player.y,
    axis.x * speed * dt,
    axis.y * speed * dt,
    PLAYER_RADIUS,
    allowKillerRoom,
    blockers,
  );
  player.x = next.x;
  player.y = next.y;
}
