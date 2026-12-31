/** 새로고침해도 30초 안이면 같은 자리로 돌아오기 위한 재접속 표 (이 탭에만 저장) */
const KEY = "mystery.seat";
const GRACE_MS = 30_000;

export function saveSeat(token: string): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ token, at: Date.now() }));
  } catch {
    // 저장소를 못 쓰는 브라우저면 새로고침 재접속만 안 된다
  }
}

/** 저장된 표를 꺼내고 지운다. 30초가 지났으면 null */
export function takeSeat(): string | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const seat = raw ? (JSON.parse(raw) as { token?: unknown; at?: unknown }) : null;
    return typeof seat?.token === "string" && Date.now() - Number(seat.at) < GRACE_MS ? seat.token : null;
  } catch {
    return null;
  }
}
