/**
 * 접속할 Colyseus 서버 주소. 위에서부터 먼저 맞는 것을 쓴다.
 * 1. 디스코드 액티비티 안: 디스코드 프록시 경로 /.proxy/colyseus
 * 2. 주소창 ?server=<주소> : 그 서버로 접속하고 이 브라우저에 기억한다. (예: 내 PC 서버의 trycloudflare 주소)
 *    ?server=default 로 기억을 지우고 기본 서버로 돌아간다.
 * 3. 이 브라우저에 기억된 서버 주소
 * 4. VITE_SERVER_URL 환경변수
 * 5. 배포 빌드: Render 서버 / 로컬 개발: http://127.0.0.1:2567
 */
export function isDiscordActivity(): boolean {
  return new URLSearchParams(window.location.search).has("frame_id");
}

/** 배포된 게임 서버 (Render). 비밀 정보가 아니라 코드에 둔다. */
export const DEPLOYED_SERVER_URL = "https://mystery-scent.onrender.com";
const STORE_KEY = "mystery-scent:server";

/** http(s) 주소만 받는다. 끝의 / 는 뗀다. */
export function normalizeServer(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  try {
    const url = new URL(text.includes("://") ? text : `https://${text}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin + url.pathname.replace(/\/$/, "");
  } catch {
    return null;
  }
}

function readStored(): string | null {
  try {
    return localStorage.getItem(STORE_KEY);
  } catch {
    return null;
  }
}

/** 직접 고른 서버를 기억한다. null 이면 기본 서버로 돌아간다. */
export function rememberServer(value: string | null): void {
  try {
    if (value) localStorage.setItem(STORE_KEY, value);
    else localStorage.removeItem(STORE_KEY);
  } catch {
    // 저장소를 못 쓰는 환경이면 이번 접속에만 쓴다.
  }
}

function defaultServer(): string {
  const fromEnv = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  if (import.meta.env.PROD) return DEPLOYED_SERVER_URL;
  return "http://127.0.0.1:2567";
}

/** 주소창 ?server= 을 읽어 기억해 둔다 (첫 화면에서 한 번) */
function applyQuery(): string | null {
  const param = new URLSearchParams(window.location.search).get("server");
  if (param === null) return null;
  if (param === "default") {
    rememberServer(null);
    return null;
  }
  const url = normalizeServer(param);
  if (url) rememberServer(url);
  return url;
}

export function serverEndpoint(): string {
  if (isDiscordActivity()) return `${window.location.origin}/.proxy/colyseus`;
  return applyQuery() ?? readStored() ?? defaultServer();
}

/** 화면 표시용: 지금 기본 서버가 아닌 서버를 쓰는지 */
export function customServer(): string | null {
  if (isDiscordActivity()) return null;
  return applyQuery() ?? readStored();
}
