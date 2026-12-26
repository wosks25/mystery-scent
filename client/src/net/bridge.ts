import {
  makeRoomCode,
  type ChatMessage,
  type ClueMessage,
  type SoundMessage,
  type SfxCueMessage,
  type CoopRequestMessage,
  type FlashlightMessage,
  type FriskResultMessage,
  type IdentityMessage,
  type KillCooldownMessage,
  type StealthMessage,
  type MyBombMessage,
  type NoticeMessage,
  type SurveillanceMessage,
} from "@mystery/shared";
import { Client, type Room } from "@colyseus/sdk";
import { eventBus } from "../bridge/EventBus";
import { EMPTY_ROOM, toRoomView } from "./snapshot";

import { startDiscordSession } from "./discord";
import { isDiscordActivity, serverEndpoint } from "./endpoint";

const ENDPOINT = serverEndpoint();

let started = false;
let room: Room | null = null;
let lastSessionId = "";
const offs: Array<() => void> = [];

export function startNetwork(): void {
  if (started) return;
  started = true;
  eventBus.on("ui:create", ({ nickname }) => {
    void connect("create", nickname);
  });
  eventBus.on("ui:join", ({ nickname, code }) => {
    void connect("join", nickname, code);
  });
  eventBus.on("ui:leave", () => {
    void leaveCurrent(true);
  });
  eventBus.on("game:ready", () => {
    if (lastSessionId) eventBus.emit("session", { sessionId: lastSessionId });
    if (room?.state) eventBus.emit("state", toRoomView(room.state));
  });
  if (isDiscordActivity()) void connectDiscord();
}

/** 디스코드 액티비티: 로그인 후 같은 음성 채널 사람들과 같은 방에 자동 입장 */
async function connectDiscord(): Promise<void> {
  eventBus.emit("net:status", { status: "connecting" });
  try {
    const session = await startDiscordSession();
    const client = new Client(ENDPOINT);
    const options = { nickname: session.nickname, code: session.roomCode };
    // 방이 있으면 참가, 없으면 생성. 동시에 생성하려다 밀리면 한 번 더 참가한다.
    try {
      room = await client.join("game", options);
    } catch {
      try {
        room = await client.create("game", options);
      } catch {
        room = await client.join("game", options);
      }
    }
    bindRoom(room);
  } catch (error) {
    room = null;
    eventBus.emit("net:status", { status: "error", error: `디스코드 연결 실패: ${errorText(error)}` });
  }
}

async function connect(kind: "create" | "join", nickname: string, code?: string): Promise<void> {
  eventBus.emit("net:status", { status: "connecting" });
  await leaveCurrent(false);
  const client = new Client(ENDPOINT);
  try {
    room = kind === "create"
      ? await createWithRetry(client, nickname)
      : await client.join("game", { nickname, code: (code ?? "").trim().toUpperCase() });
    bindRoom(room);
  } catch (error) {
    room = null;
    eventBus.emit("net:status", { status: "error", error: errorText(error) });
  }
}

async function createWithRetry(client: Client, nickname: string): Promise<Room> {
  let last: unknown;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await client.create("game", { nickname, code: makeRoomCode() });
    } catch (error) {
      last = error;
    }
  }
  throw last;
}

function bindRoom(next: Room): void {
  lastSessionId = next.sessionId;
  eventBus.emit("session", { sessionId: next.sessionId });

  const onState = (state: unknown) => {
    eventBus.emit("state", toRoomView(state as Parameters<typeof toRoomView>[0]));
    eventBus.emit("net:status", { status: "inroom" });
  };
  next.onStateChange(onState);
  offs.push(() => next.onStateChange.remove(onState));
  if (next.state) onState(next.state);

  offs.push(next.onMessage("chat", (message: ChatMessage) => eventBus.emit("chat", message)));
  offs.push(next.onMessage("identity", (message: IdentityMessage) => eventBus.emit("identity", message)));
  offs.push(next.onMessage("notice", (message: NoticeMessage) => eventBus.emit("notice", message)));
  offs.push(next.onMessage("myBomb", (message: MyBombMessage) => eventBus.emit("myBomb", message)));
  offs.push(eventBus.on("pos", (pos) => next.send("pos", pos)));
  offs.push(eventBus.on("ui:setKillMode", (mode) => next.send("setKillMode", { mode })));
  offs.push(eventBus.on("ui:start", () => next.send("start")));
  offs.push(eventBus.on("ui:chat", ({ text }) => next.send("chat", { text })));
  offs.push(eventBus.on("ui:setAlive", ({ alive }) => next.send("debugSetAlive", { alive })));
  offs.push(eventBus.on("ui:travel", ({ portalId, destFloor }) => next.send("travel", { portalId, destFloor })));
  offs.push(eventBus.on("ui:farm", ({ spotId }) => next.send("farm", { spotId })));
  offs.push(eventBus.on("ui:trashDrop", (payload) => next.send("trashDrop", payload)));
  offs.push(eventBus.on("ui:trashTake", (payload) => next.send("trashTake", payload)));
  offs.push(eventBus.on("ui:useItem", (payload) => next.send("useItem", payload)));
  offs.push(eventBus.on("ui:inspectCorpse", (payload) => next.send("inspectCorpse", payload)));
  offs.push(eventBus.on("ui:wash", () => next.send("wash")));
  offs.push(eventBus.on("ui:fuse", () => next.send("fuse")));
  offs.push(eventBus.on("ui:breaker", () => next.send("breaker")));
  offs.push(eventBus.on("ui:sink", () => next.send("sink")));
  offs.push(eventBus.on("ui:give", (payload) => next.send("give", payload)));
  offs.push(eventBus.on("ui:steal", (payload) => next.send("steal", payload)));
  offs.push(eventBus.on("ui:stealth", () => next.send("stealth")));
  offs.push(eventBus.on("ui:setDeductionMin", (payload) => next.send("setDeductionMin", payload)));
  offs.push(eventBus.on("ui:setMap", (payload) => next.send("setMap", payload)));
  offs.push(next.onMessage("stealth", (m: StealthMessage) => eventBus.emit("stealth", m)));
  offs.push(next.onMessage("killCooldown", (m: KillCooldownMessage) => eventBus.emit("killCooldown", m)));
  offs.push(eventBus.on("ui:callDeduction", () => next.send("callDeduction")));
  offs.push(eventBus.on("ui:vote", (payload) => next.send("vote", payload)));
  offs.push(eventBus.on("ui:coopReply", (payload) => next.send("coopReply", payload)));
  offs.push(next.onMessage("clue", (m: ClueMessage) => eventBus.emit("clue", m)));
  offs.push(next.onMessage("sound", (m: SoundMessage) => eventBus.emit("sound", m)));
  offs.push(next.onMessage("sfx", (m: SfxCueMessage) => eventBus.emit("sfx", m)));
  offs.push(next.onMessage("friskResult", (m: FriskResultMessage) => eventBus.emit("friskResult", m)));
  offs.push(next.onMessage("coopRequest", (m: CoopRequestMessage) => eventBus.emit("coopRequest", m)));
  offs.push(next.onMessage("surveillance", (m: SurveillanceMessage) => eventBus.emit("surveillance", m)));
  offs.push(next.onMessage("flashlight", (m: FlashlightMessage) => eventBus.emit("flashlight", m)));

  next.onLeave(() => {
    if (room !== next) return;
    room = null;
    lastSessionId = "";
    clearRoomBindings();
    eventBus.emit("state", EMPTY_ROOM);
    eventBus.emit("net:status", { status: "idle" });
  });
}

async function leaveCurrent(notify: boolean): Promise<void> {
  const current = room;
  room = null;
  clearRoomBindings();
  // 화면은 서버 응답을 기다리지 않고 바로 메인으로 돌린다 (느린 서버·끊긴 연결에서도 나가지도록)
  if (notify) {
    lastSessionId = "";
    eventBus.emit("state", EMPTY_ROOM);
    eventBus.emit("net:status", { status: "idle" });
  }
  if (!current) return;
  await Promise.race([current.leave().catch(() => undefined), new Promise((resolve) => setTimeout(resolve, 3000))]);
}

function clearRoomBindings(): void {
  while (offs.length > 0) offs.pop()?.();
}

function errorText(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/not found|no rooms|seat reservation/i.test(message)) return "해당 코드의 방이 없습니다.";
  if (message.includes("이미 시작")) return message;
  if (message.includes("방 코드")) return message;
  return message || "방에 연결하지 못했습니다.";
}
