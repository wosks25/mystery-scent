import {
  makeRoomCode,
  type CameraViewMessage,
  type CctvFeed,
  type FootprintMessage,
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
  type MyCamerasMessage,
  type NoticeMessage,
  type SurveillanceMessage,
  type TutorialMessage,
  type TutorialRole,
} from "@mystery/shared";
import { Client, CloseCode, type Room } from "@colyseus/sdk";
import { eventBus } from "../bridge/EventBus";
import { EMPTY_ROOM, toRoomView } from "./snapshot";

import { startDiscordSession } from "./discord";
import { isDiscordActivity, serverEndpoint } from "./endpoint";
import { watchLink } from "./link";
import { saveSeat, takeSeat } from "./seat";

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
  eventBus.on("ui:tutorial", ({ role }) => {
    void connectTutorial(role);
  });
  eventBus.on("ui:leave", () => {
    void leaveCurrent(true);
  });
  eventBus.on("game:ready", () => {
    if (lastSessionId) eventBus.emit("session", { sessionId: lastSessionId });
    if (room?.state) eventBus.emit("state", toRoomView(room.state));
  });
  // 새로고침·앱 전환으로 페이지가 닫히면 자리표를 남기고, 다시 열렸을 때 그 자리로 돌아간다
  window.addEventListener("pagehide", () => {
    if (room) saveSeat(room.reconnectionToken);
  });
  const seat = takeSeat();
  if (seat) void resume(seat);
  else if (isDiscordActivity()) void connectDiscord();
}

async function resume(token: string): Promise<void> {
  eventBus.emit("net:status", { status: "connecting", detail: "하던 게임으로 돌아가는 중..." });
  try {
    room = await new Client(ENDPOINT).reconnect(token);
    bindRoom(room);
  } catch {
    room = null;
    if (isDiscordActivity()) void connectDiscord();
    else eventBus.emit("net:status", { status: "error", error: "하던 게임으로 돌아가지 못했습니다. 30초가 지났거나 방이 사라졌습니다." });
  }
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
    room = await retryNetwork(() => kind === "create"
      ? createWithRetry(client, nickname)
      : client.join("game", { nickname, code: (code ?? "").trim().toUpperCase() }));
    bindRoom(room);
  } catch (error) {
    room = null;
    eventBus.emit("net:status", { status: "error", error: errorText(error) });
  }
}

/** 튜토리얼: 나만 들어가는 연습방을 만든다 */
async function connectTutorial(role: TutorialRole): Promise<void> {
  // 완료 창에서 다시 시작할 때 앞 연습방 화면이 남지 않게 메인으로 돌린 뒤 들어간다
  await leaveCurrent(true);
  eventBus.emit("net:status", { status: "connecting", detail: "튜토리얼을 준비하는 중..." });
  const client = new Client(ENDPOINT);
  try {
    room = await retryNetwork(() => createWithRetry(client, "나", role));
    bindRoom(room);
    room.send("start");
  } catch (error) {
    room = null;
    eventBus.emit("net:status", { status: "error", error: errorText(error) });
  }
}

/** 연결 자체가 안 된 오류 (서버가 잠들었거나 재시작 중, 인터넷 끊김) */
function isNetworkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return error instanceof TypeError || /load failed|failed to fetch|networkerror|network request|timed? ?out|ECONN|502|503|504/i.test(message);
}

/**
 * 무료 서버는 한동안 아무도 없으면 잠들고 깨는 데 약 50초 걸린다.
 * 연결 오류면 최대 약 70초 동안 다시 시도한다. (방이 없다는 등 서버가 답한 오류는 바로 보여준다)
 */
async function retryNetwork<T>(run: () => Promise<T>): Promise<T> {
  const started = Date.now();
  let wait = 2000;
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if (!isNetworkError(error) || Date.now() - started > 70_000) throw error;
      eventBus.emit("net:status", { status: "connecting", detail: `서버를 깨우는 중입니다… (최대 1분, ${attempt}번째 재시도)` });
      await new Promise((resolve) => setTimeout(resolve, wait));
      wait = Math.min(8000, wait * 1.5);
    }
  }
}

async function createWithRetry(client: Client, nickname: string, tutorial?: TutorialRole): Promise<Room> {
  let last: unknown;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const code = makeRoomCode();
      return await (tutorial ? client.create("tutorial", { nickname, code, role: tutorial }) : client.create("game", { nickname, code }));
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
  offs.push(next.onMessage("myCameras", (message: MyCamerasMessage) => eventBus.emit("myCameras", message)));
  offs.push(next.onMessage("cameraView", (message: CameraViewMessage) => eventBus.emit("cameraView", message)));
  offs.push(eventBus.on("ui:cameraView", (payload) => next.send("cameraView", payload)));
  offs.push(eventBus.on("ui:takeCamera", (payload) => next.send("takeCamera", payload)));
  offs.push(...watchLink(next));
  offs.push(eventBus.on("pos", (pos) => {
    // 끊긴 동안의 위치는 쌓아 두지 않는다 (돌아오면 서버 위치로 맞춘다)
    if (!next.reconnection.isReconnecting) next.send("pos", pos);
  }));
  offs.push(eventBus.on("ui:setKillMode", (mode) => next.send("setKillMode", { mode })));
  offs.push(eventBus.on("ui:start", () => next.send("start")));
  offs.push(eventBus.on("ui:chat", ({ text, whisper }) => next.send("chat", { text, whisper: Boolean(whisper) })));
  offs.push(eventBus.on("ui:rename", ({ nickname }) => next.send("rename", { nickname })));
  offs.push(eventBus.on("ui:radar", ({ on }) => next.send("radar", { on })));
  offs.push(eventBus.on("ui:bodyCheck", ({ targetId }) => next.send("bodyCheck", { targetId })));
  offs.push(next.onMessage("bodyCheckCooldown", (m: { until: number }) => eventBus.emit("bodyCheckCooldown", m)));
  offs.push(next.onMessage("radar", (m: { npcs: { id: string; floor: string; x: number; y: number }[] }) => eventBus.emit("radar", m)));
  offs.push(eventBus.on("ui:setAlive", ({ alive }) => next.send("debugSetAlive", { alive })));
  offs.push(eventBus.on("ui:travel", ({ portalId, destFloor }) => next.send("travel", { portalId, destFloor })));
  offs.push(eventBus.on("ui:farm", ({ spotId }) => next.send("farm", { spotId })));
  offs.push(eventBus.on("ui:trashDrop", (payload) => next.send("trashDrop", payload)));
  offs.push(eventBus.on("ui:trashTake", (payload) => next.send("trashTake", payload)));
  offs.push(eventBus.on("ui:useItem", (payload) => next.send("useItem", payload)));
  offs.push(eventBus.on("ui:inspectCorpse", (payload) => next.send("inspectCorpse", payload)));
  offs.push(eventBus.on("ui:reportCorpse", (payload) => next.send("reportCorpse", payload)));
  offs.push(eventBus.on("ui:run", (payload) => next.send("run", payload)));
  offs.push(eventBus.on("ui:talkNpc", (payload) => next.send("talkNpc", payload)));
  offs.push(eventBus.on("ui:cctv", (payload) => next.send("cctv", payload)));
  offs.push(eventBus.on("ui:jobSkill", () => next.send("jobSkill", {})));
  offs.push(next.onMessage("jobSkillCooldown", (m: { until: number }) => eventBus.emit("jobSkillCooldown", m)));
  offs.push(next.onMessage("sprint", (m: { ms: number }) => eventBus.emit("sprint", { ms: Number(m?.ms) || 0 })));
  offs.push(eventBus.on("ui:kick", ({ sessionId }) => next.send("kick", { sessionId })));
  offs.push(eventBus.on("ui:forfeit", () => next.send("forfeitKiller", {})));
  offs.push(next.onMessage("footprints", (m: FootprintMessage) => eventBus.emit("footprints", m)));
  offs.push(next.onMessage("cctv", (m: CctvFeed) => eventBus.emit("cctv", m)));
  offs.push(next.onMessage("cctvStop", (m: { reason: string }) => eventBus.emit("cctvStop", m)));
  offs.push(eventBus.on("ui:wash", () => next.send("wash")));
  offs.push(eventBus.on("ui:fuse", () => next.send("fuse")));
  offs.push(eventBus.on("ui:breaker", () => next.send("breaker")));
  offs.push(eventBus.on("ui:sink", () => next.send("sink")));
  offs.push(eventBus.on("ui:give", (payload) => next.send("give", payload)));
  offs.push(eventBus.on("ui:steal", (payload) => next.send("steal", payload)));
  offs.push(eventBus.on("ui:stealth", () => next.send("stealth")));
  offs.push(eventBus.on("ui:setDeductionMin", (payload) => next.send("setDeductionMin", payload)));
  offs.push(eventBus.on("ui:setSoundDirection", (payload) => next.send("setSoundDirection", payload)));
  offs.push(eventBus.on("ui:setMap", (payload) => next.send("setMap", payload)));
  offs.push(next.onMessage("stealth", (m: StealthMessage) => eventBus.emit("stealth", m)));
  offs.push(next.onMessage("killCooldown", (m: KillCooldownMessage) => eventBus.emit("killCooldown", m)));
  offs.push(eventBus.on("ui:callDeduction", () => next.send("callDeduction")));
  offs.push(eventBus.on("ui:vote", (payload) => next.send("vote", payload)));
  offs.push(eventBus.on("ui:coopReply", (payload) => next.send("coopReply", payload)));
  offs.push(next.onMessage("tutorial", (m: TutorialMessage) => eventBus.emit("tutorial", m)));
  offs.push(eventBus.on("ui:tutorialSkip", () => next.send("tutorialSkip")));
  offs.push(() => eventBus.emit("tutorial", null));
  offs.push(next.onMessage("clue", (m: ClueMessage) => eventBus.emit("clue", m)));
  offs.push(next.onMessage("sound", (m: SoundMessage) => eventBus.emit("sound", m)));
  offs.push(next.onMessage("sfx", (m: SfxCueMessage) => eventBus.emit("sfx", m)));
  offs.push(next.onMessage("friskResult", (m: FriskResultMessage) => eventBus.emit("friskResult", m)));
  offs.push(next.onMessage("coopRequest", (m: CoopRequestMessage) => eventBus.emit("coopRequest", m)));
  offs.push(next.onMessage("surveillance", (m: SurveillanceMessage) => eventBus.emit("surveillance", m)));
  offs.push(next.onMessage("flashlight", (m: FlashlightMessage) => eventBus.emit("flashlight", m)));
  offs.push(next.onMessage("frozen", (m: { ms: number }) => eventBus.emit("frozen", { ms: Number(m?.ms) || 0 })));

  next.onLeave((code) => {
    if (room !== next) return;
    room = null;
    lastSessionId = "";
    clearRoomBindings();
    eventBus.emit("state", EMPTY_ROOM);
    eventBus.emit("net:status", { status: "idle" });
    if (code === CloseCode.FAILED_TO_RECONNECT) {
      eventBus.emit("net:status", { status: "error", error: "30초 안에 다시 연결하지 못해 게임에서 나왔습니다." });
    }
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
  if (/not found|no rooms|seat reservation/i.test(message)) return "해당 코드의 방이 없거나 이미 가득 찼습니다(최대 10명). 게임이 진행 중이어도 들어갈 수 없습니다.";
  if (message.includes("이미 시작")) return message;
  if (message.includes("방 코드")) return message;
  if (isNetworkError(error)) return "서버에 연결하지 못했습니다. 잠시 뒤 다시 눌러 주세요. (서버가 업데이트 중이었다면 방이 사라졌을 수 있습니다)";
  return message || "방에 연결하지 못했습니다.";
}
