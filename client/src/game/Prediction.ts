import { BASE_SPEED, PLAYER_RADIUS, STUDENT_SPEED_BONUS, moveBody, type FloorId, type Wall } from "@mystery/shared";

/**
 * 서버 좌표와 이만큼 넘게 어긋나면(엘리베이터·계단 이동, 막힘 판정 차이) 바로 서버 좌표로 맞춘다.
 * 움직이는 중에는 서버 좌표가 지연만큼 뒤처져 있으므로 더 넉넉하게 본다.
 */
const SNAP_DISTANCE = 72;
const SNAP_DISTANCE_MOVING = 200;
/** 멈춰 있을 때 서버 좌표로 끌어당기는 비율 (상태 수신 1회당) */
const SETTLE_RATE = 0.3;
const SERVER_TICK_SEC = 0.02;
/** 탭 전환 등으로 프레임이 크게 멈췄을 때 한 번에 움직이는 최대 시간 */
const MAX_STEP_SEC = 0.25;

/**
 * 내 캐릭터 이동.
 * 서버 응답(왕복 지연)을 기다리지 않고 키 입력 즉시 같은 충돌 규칙(shared/moveBody)으로 움직이고,
 * 그 위치를 서버에 보낸다. 서버는 속도·벽 충돌을 검증해 받아들인다(server PositionSystem).
 * 서버가 거부했거나 강제로 옮겼으면(warp) 서버 좌표로 맞춘다.
 */
export class LocalPrediction {
  x = 0;
  y = 0;
  floor: FloorId | null = null;
  /** 마지막으로 맞춘 서버 강제 이동 번호 */
  warp = -1;

  reset(): void {
    this.floor = null;
    this.warp = -1;
  }

  /** 서버 상태가 도착할 때 호출 */
  reconcile(floor: FloorId, serverX: number, serverY: number, warp: number, moving: boolean): void {
    const limit = moving ? SNAP_DISTANCE_MOVING : SNAP_DISTANCE;
    if (this.warp !== warp || this.floor !== floor || Math.hypot(serverX - this.x, serverY - this.y) > limit) {
      this.warp = warp;
      this.floor = floor;
      this.x = serverX;
      this.y = serverY;
      return;
    }
    // 움직이는 동안 서버 좌표는 지연만큼 뒤처져 있으므로 끌어당기지 않는다.
    if (moving) return;
    this.x += (serverX - this.x) * SETTLE_RATE;
    this.y += (serverY - this.y) * SETTLE_RATE;
  }

  /** 매 프레임 호출. 서버 MovementSystem.integrate 와 같은 규칙. */
  step(axisX: number, axisY: number, dtSec: number, opts: { fast: boolean; killer: boolean; blockers: Wall[] }): void {
    if (!this.floor) return;
    const len = Math.hypot(axisX, axisY);
    if (len === 0) return;
    const scale = len > 1 ? 1 / len : 1;
    const speed = opts.fast ? BASE_SPEED * STUDENT_SPEED_BONUS : BASE_SPEED;
    // 서버 틱(20ms)과 같은 간격으로 나눠 움직여 벽을 뚫거나 판정이 달라지지 않게 한다.
    let remaining = Math.min(dtSec, MAX_STEP_SEC);
    while (remaining > 0) {
      const dt = Math.min(SERVER_TICK_SEC, remaining);
      remaining -= dt;
      const next = moveBody(
        this.floor,
        this.x,
        this.y,
        axisX * scale * speed * dt,
        axisY * scale * speed * dt,
        PLAYER_RADIUS,
        opts.killer,
        opts.blockers,
      );
      this.x = next.x;
      this.y = next.y;
    }
  }
}
