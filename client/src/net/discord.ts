import { ROOM_CODE_CHARS } from "@mystery/shared";
import { serverEndpoint } from "./endpoint";

export interface DiscordSession {
  nickname: string;
  /** 같은 음성 채널(액티비티 인스턴스)의 플레이어가 같은 방에 모이도록 만든 4자리 방 코드 */
  roomCode: string;
}

/** 액티비티 인스턴스 id → 4자리 방 코드 (같은 인스턴스면 항상 같은 코드) */
export function codeFromInstance(instanceId: string): string {
  let h = 2166136261;
  for (let i = 0; i < instanceId.length; i += 1) {
    h ^= instanceId.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  let code = "";
  for (let i = 0; i < 4; i += 1) {
    code += ROOM_CODE_CHARS[h % ROOM_CODE_CHARS.length];
    h = (Math.floor(h / ROOM_CODE_CHARS.length) ^ Math.imul(h, 31)) >>> 0;
  }
  return code;
}

/**
 * 디스코드 Embedded App SDK 로 로그인하고 닉네임·방 코드를 얻는다.
 * 필요한 환경변수: VITE_DISCORD_CLIENT_ID (클라이언트), DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET (서버)
 */
export async function startDiscordSession(): Promise<DiscordSession> {
  const clientId = import.meta.env.VITE_DISCORD_CLIENT_ID as string | undefined;
  if (!clientId) throw new Error("VITE_DISCORD_CLIENT_ID 가 설정되지 않았습니다.");
  const { DiscordSDK } = await import("@discord/embedded-app-sdk");
  const sdk = new DiscordSDK(clientId);
  await sdk.ready();
  const { code } = await sdk.commands.authorize({
    client_id: clientId,
    response_type: "code",
    state: "",
    prompt: "none",
    scope: ["identify"],
  });
  const res = await fetch(`${serverEndpoint()}/api/discord/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
  const data = (await res.json()) as { access_token?: string; error?: string };
  if (!res.ok || !data.access_token) throw new Error(data.error ?? "디스코드 인증에 실패했습니다.");
  const auth = await sdk.commands.authenticate({ access_token: data.access_token });
  const user = auth.user as { global_name?: string | null; username: string };
  return {
    nickname: (user.global_name || user.username).slice(0, 10),
    roomCode: codeFromInstance(sdk.instanceId),
  };
}
