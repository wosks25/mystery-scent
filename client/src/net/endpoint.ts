/**
 * 접속할 Colyseus 서버 주소.
 * - 디스코드 액티비티 안: 디스코드 프록시 경로 /.proxy/colyseus (포털 URL 매핑 `/colyseus` → 서버)
 * - VITE_SERVER_URL 환경변수가 있으면 그 주소 (배포용, 예: https://xxxx.colyseus.cloud)
 * - 그 외(로컬 개발): http://127.0.0.1:2567
 */
export function isDiscordActivity(): boolean {
  return new URLSearchParams(window.location.search).has("frame_id");
}

export function serverEndpoint(): string {
  if (isDiscordActivity()) return `${window.location.origin}/.proxy/colyseus`;
  const fromEnv = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  return "http://127.0.0.1:2567";
}
