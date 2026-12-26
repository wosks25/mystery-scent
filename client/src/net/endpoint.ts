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

/** 초대 링크 ?join=코드 에서 방 코드를 읽는다 (없으면 "") */
export function inviteCodeFromUrl(): string {
  const raw = new URLSearchParams(window.location.search).get("join") ?? "";
  const code = raw.trim().toUpperCase();
  return /^[A-Z0-9]{4}$/.test(code) ? code : "";
}

/** 주소창에서 ?join= 을 지운다 (참가한 뒤 새로고침해도 다시 초대 화면이 뜨지 않게) */
export function clearInviteFromUrl(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("join")) return;
  url.searchParams.delete("join");
  window.history.replaceState(null, "", url.toString());
}

/** 친구에게 보낼 초대 링크. 내 PC 서버 등 다른 서버를 쓰는 중이면 그 주소도 함께 넣는다. */
export function inviteLink(code: string): string {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set("join", code);
  // 서버를 항상 적어 보낸다. 기본 서버면 "default" — 받는 사람 브라우저에 예전 서버 주소(꺼진 내 PC 터널 등)가
  // 기억돼 있어도 그것을 지우고 방장과 같은 서버로 접속한다. (예전에 "Load failed" 가 났던 원인)
  const custom = customServer();
  url.searchParams.set("server", custom && custom !== defaultServer() ? custom : "default");
  return url.toString();
}

/** 글자를 클립보드에 복사. 성공하면 true */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // http 주소·오래된 브라우저: 숨긴 입력칸으로 복사
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
