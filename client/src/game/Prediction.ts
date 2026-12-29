import { BASE_SPEED, PLAYER_RADIUS, STUDENT_SPEED_BONUS, moveBody, type FloorId, type Wall } from "@mystery/shared";

/**
 * 안전장치: 멈춘 상태에서 서버 좌표와 이만큼 넘게, 이 시간 넘게 어긋나 있으면 서버 좌표로 맞춘다.
 * (평소에는 서버가 warp 번호로 되돌림을 알려 주므로 거의 쓰이지 않는다)
 */
const STUCK_DISTANCE = 120;
const STUCK_MS = 2500;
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

  private apartSince = 0;

  /**
   * 서버 상태가 도착할 때 호출.
   * 서버 좌표는 네트워크 지연만큼 늘 뒤처져 있으므로 평소에는 따라가지 않는다(= 뒤로 끌려가지 않음).
   * 서버가 강제로 옮겼거나 막혀서 되돌렸을 때(warp 번호 변경), 층이 바뀌었을 때만 서버 좌표로 맞춘다.
   */
  reconcile(floor: FloorId, serverX: number, serverY: number, warp: number, moving: boolean, now: number): void {
    if (this.warp !== warp || this.floor !== floor) {
      this.snap(floor, serverX, serverY, warp);
      return;
    }
    const apart = !moving && Math.hypot(serverX - this.x, serverY - this.y) > STUCK_DISTANCE;
    if (!apart) {
      this.apartSince = 0;
      return;
    }
    if (this.apartSince === 0) this.apartSince = now;
    if (now - this.apartSince > STUCK_MS) this.snap(floor, serverX, serverY, warp);
  }

  private snap(floor: FloorId, x: number, y: number, warp: number): void {
    this.warp = warp;
    this.floor = floor;
    this.x = x;
    this.y = y;
    this.apartSince = 0;
  }

  /** 매 프레임 호출. 서버 MovementSystem.integrate 와 같은 규칙. */
  step(axisX: number, axisY: number, dtSec: number, opts: { fast: boolean; killer: boolean; blockers: Wall[]; boost?: number }): void {
    if (!this.floor) return;
    const len = Math.hypot(axisX, axisY);
    if (len === 0) return;
    const scale = len > 1 ? 1 / len : 1;
    const speed = (opts.fast ? BASE_SPEED * STUDENT_SPEED_BONUS : BASE_SPEED) * (opts.boost ?? 1);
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
