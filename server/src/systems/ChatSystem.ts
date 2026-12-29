import { CHAT_MAX, type ChatChannel } from "@mystery/shared";

export function parseChatText(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = filterProfanity(raw.trim().slice(0, CHAT_MAX));
  return text.length > 0 ? text : null;
}

/**
 * 욕설 거르기: 흔한 욕을 *** 로 가린다. 글자 사이에 띄어쓰기·특수문자를 넣어도 잡는다.
 * 완벽하지 않으니 심한 경우는 방장이 로비에서 내보내면 된다.
 */
const PROFANITY = [
  "씨발", "시발", "씨바", "시바", "씨팔", "시팔", "ㅅㅂ", "ㅆㅂ", "ㅅ발",
  "병신", "븅신", "ㅂㅅ", "개새끼", "개새기", "개색기", "개색끼", "ㅅㄲ",
  "좆", "존나", "졸라", "ㅈㄴ", "니미", "느금", "애미", "애비", "엠창", "지랄", "ㅈㄹ",
  "미친놈", "미친년", "닥쳐", "꺼져", "fuck", "shit", "bitch",
];
const PROFANITY_RE = new RegExp(
  PROFANITY.map((word) => [...word].map((ch) => ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[\\s._\\-*~!@#0-9]*")).join("|"),
  "gi",
);

export function filterProfanity(text: string): string {
  return text.replace(PROFANITY_RE, (hit) => "*".repeat(Math.min(hit.replace(/\s/g, "").length, 4)));
}

export function channelFor(isAlive: boolean): Exclude<ChatChannel, "SYSTEM" | "WHISPER"> {
  return isAlive ? "SURVIVOR" : "GHOST";
}

export function canReceive(channel: Exclude<ChatChannel, "SYSTEM" | "WHISPER">, isAlive: boolean): boolean {
  return channel === "SURVIVOR" ? isAlive : !isAlive;
}

/** 속삭임이 들리는 거리 (같은 층, 살아 있는 사람만) */
export const WHISPER_RANGE = 220;
