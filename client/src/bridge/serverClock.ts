/**
 * 서버 시각 맞추기. 휴대폰·PC 시계가 틀려도 쿨타임·폭탄·투표의 남은 시간이 맞게 보이게 한다.
 * 서버 시각(…Until, …At)과 비교할 때는 Date.now() 대신 serverNow() 를 쓴다.
 * 최근 측정값 중 왕복 시간이 가장 짧은(가장 정확한) 것을 쓴다.
 */
interface Sample {
  offset: number;
  roundTrip: number;
}

const KEEP = 5;
let samples: Sample[] = [];
let offset = 0;

export function resetServerClock(): void {
  samples = [];
  offset = 0;
}

/** sentAt·receivedAt 은 이 기기 시각, serverAt 은 서버가 답한 시각 */
export function observeClock(sentAt: number, serverAt: number, receivedAt: number): void {
  const roundTrip = receivedAt - sentAt;
  if (![sentAt, serverAt, receivedAt].every(Number.isFinite) || roundTrip < 0) return;
  samples = [...samples, { offset: serverAt - (sentAt + receivedAt) / 2, roundTrip }].slice(-KEEP);
  offset = samples.reduce((best, s) => (s.roundTrip < best.roundTrip ? s : best)).offset;
}

export function serverNow(deviceNow = Date.now()): number {
  return deviceNow + offset;
}
