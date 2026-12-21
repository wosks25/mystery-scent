import { CHAT_MAX, type ChatChannel } from "@mystery/shared";

export function parseChatText(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim().slice(0, CHAT_MAX);
  return text.length > 0 ? text : null;
}

export function channelFor(isAlive: boolean): Exclude<ChatChannel, "SYSTEM"> {
  return isAlive ? "SURVIVOR" : "GHOST";
}

export function canReceive(channel: Exclude<ChatChannel, "SYSTEM">, isAlive: boolean): boolean {
  return channel === "SURVIVOR" ? isAlive : !isAlive;
}
