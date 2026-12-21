/**
 * 접속할 Colyseus 서버 주소.
 * - 디스코드 액티비티 안: 디스코드 프록시 경로 /.proxy/colyseus (포털 URL 매핑 `/colyseus` → 서버)
 * - VITE_SERVER_URL 환경변수가 있으면 그 주소 (배포용, 예: https://xxxx.colyseus.cloud)
 * - 배포 빌드(npm run build)인데 환경변수가 없으면: Render 서버 주소
 * - 그 외(로컬 개발): http://127.0.0.1:2567
 */
export function isDiscordActivity(): boolean {
  return new URLSearchParams(window.location.search).has("frame_id");
}

/** 배포된 게임 서버 (Render). 비밀 정보가 아니라 코드에 둔다. */
const DEPLOYED_SERVER_URL = "https://mystery-scent.onrender.com";

export function serverEndpoint(): string {
  if (isDiscordActivity()) return `${window.location.origin}/.proxy/colyseus`;
  const fromEnv = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  if (import.meta.env.PROD) return DEPLOYED_SERVER_URL;
  return "http://127.0.0.1:2567";
}
