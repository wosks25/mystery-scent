import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Client, type Room } from "@colyseus/sdk";
import { Server, matchMaker } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { TUTORIAL_STEPS, makeRoomCode, type FloorId, type TutorialMessage, type TutorialRole } from "@mystery/shared";
import { GameRoom } from "../src/rooms/GameRoom";
import { TutorialRoom } from "../src/rooms/TutorialRoom";

/** 직접 플레이하는 튜토리얼: 실제 서버에 접속해 진짜 행동 메시지로 단계를 넘긴다 */
const PORT = 21000 + Math.floor(Math.random() * 20000);
let server: Server;

before(async () => {
  server = new Server({ transport: new WebSocketTransport({}), greet: false });
  server.define("game", GameRoom).filterBy(["code"]);
  server.define("tutorial", TutorialRoom).filterBy(["code"]);
  await server.listen(PORT);
});
after(async () => {
  await server.gracefullyShutdown(false);
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function practice(role: TutorialRole) {
  const code = makeRoomCode();
  const room: Room = await new Client(`http://127.0.0.1:${PORT}`).create("tutorial", { code, nickname: "연습", role });
  room.reconnection.minUptime = 0;
  let guide: TutorialMessage | null = null;
  const got: Array<{ type: string; data: any }> = [];
  room.onMessage("*", (type, data) => {
    got.push({ type: String(type), data });
    if (type === "tutorial") guide = data as TutorialMessage;
  });
  const local = matchMaker.getLocalRoomById(room.roomId) as unknown as TutorialRoom;
  const state = local.state;
  const me = () => state.players.get(room.sessionId)!;
  room.send("start");
  const until = async (check: () => boolean, label: string, ms = 5000) => {
    const end = Date.now() + ms;
    while (!check()) {
      if (Date.now() > end) throw new Error(`시간 초과: ${label} (지금 ${guide ? TUTORIAL_STEPS[role][guide.index]?.id : "시작 전"}) ${JSON.stringify(got.filter((m) => m.type === "notice").slice(-3))}`);
      await wait(20);
    }
  };
  return {
    room, code, got, state, me, until,
    guide: () => guide!,
    at: (id: string) => until(() => guide !== null && TUTORIAL_STEPS[role][guide.index]?.id === id, `단계 ${id}`),
    /** 서버에서 자리를 옮긴다 (이동 시간을 줄이려고) */
    place: (floor: FloorId, x: number, y: number) => Object.assign(me(), { floor, x, y, warp: me().warp + 1 }),
    /** 안내 표시가 있는 곳으로 간다 */
    goTarget: () => {
      const t = guide!.target!;
      Object.assign(me(), { floor: t.floor, x: t.x, y: t.y, warp: me().warp + 1 });
    },
    use: (itemId: string, targetType: string, targetId: string) => {
      const slot = me().inventory.find((s) => s.itemId === itemId);
      assert.ok(slot, `가방에 ${itemId} 가 없습니다`);
      room.send("useItem", { slotUid: slot.uid, targetType, targetId });
    },
    bots: () => [...state.players.values()].filter((p) => p.sessionId !== room.sessionId),
    leave: () => room.leave().catch(() => 0),
  };
}
type Practice = Awaited<ReturnType<typeof practice>>;

/** 시민 튜토리얼을 추리 투표 직전까지 진짜 행동으로 진행하고 살인마 id 를 돌려준다 */
async function citizenToVote(p: Practice): Promise<string> {
  await p.at("move");
  p.goTarget();
  await p.at("farm");
  p.goTarget();
  p.room.send("farm", { spotId: "f-1-101" });
  await p.at("travel");
  assert.ok(p.got.some((m) => m.type === "sound" && m.data.kind === "SCREAM"), "비명이 들린다");
  assert.equal(p.guide().target!.floor, "FLOOR_1", "2층에 가려면 먼저 1층 계단으로 안내한다");
  p.goTarget();
  p.room.send("travel", { portalId: "FLOOR_1-left", destFloor: "FLOOR_2" });
  await p.at("corpse");
  p.goTarget();
  const corpse = [...p.state.corpses.values()][0]!;
  p.room.send("inspectCorpse", { corpseId: corpse.id });
  await p.at("magnifier");
  p.use("magnifier", "corpse", corpse.id);
  await p.at("witness");
  p.goTarget();
  const guard = [...p.state.npcs.values()].find((n) => n.isAlive && n.floor === "FLOOR_2")!;
  p.room.send("talkNpc", { npcId: guard.id });
  await p.at("breaker");
  assert.equal(p.state.blackout, true);
  p.place("FLOOR_1", 2100, 1390);
  p.room.send("breaker");
  await p.at("cctv");
  assert.equal(p.state.blackout, false);
  p.goTarget();
  p.room.send("cctv", { floor: "FLOOR_1" });
  await p.at("body");
  const killer = p.bots().find((b) => b.hasBlood)!;
  const said = p.got.find((m) => m.type === "notice" && String(m.data.text).startsWith(guard.name))!;
  assert.ok(said.data.text.includes(killer.characterName), "목격자가 말한 사람과 피 묻은 사람이 같다");
  p.place("FLOOR_1", killer.x + 40, killer.y);
  p.room.send("bodyCheck", { targetId: killer.sessionId });
  await p.at("call");
  p.goTarget();
  p.room.send("callDeduction");
  await p.at("vote");
  return killer.sessionId;
}

test("시민 튜토리얼: 실제 행동을 해야 다음으로 넘어가고, 맞히면 끝난다", async () => {
  const p = await practice("citizen");
  await p.at("move");
  await wait(300);
  assert.equal(p.guide().index, 0, "가만히 있으면 넘어가지 않는다");
  const killer = await citizenToVote(p);
  p.room.send("vote", { targetId: killer });
  await p.until(() => p.guide().done, "완료");
  assert.equal(p.state.winner, "CITIZEN");
  await p.leave();
});

test("시민 튜토리얼: 틀리게 지목하면 추리 소집부터 다시 한다", async () => {
  const p = await practice("citizen");
  const killer = await citizenToVote(p);
  const innocent = p.bots().find((b) => b.sessionId !== killer)!;
  p.room.send("vote", { targetId: innocent.sessionId });
  await p.at("call");
  assert.match(p.guide().hint, /살인마가 아니/);
  assert.equal(p.state.phase, "PLAYING");
  p.room.send("callDeduction");
  await p.at("vote");
  p.room.send("vote", { targetId: killer });
  await p.until(() => p.guide().done, "완료");
  await p.leave();
});

test("시민 튜토리얼에서도 살해도구는 쓸 수 없다", async () => {
  const p = await practice("citizen");
  await p.at("move");
  assert.ok(p.got.some((m) => m.type === "identity" && m.data.isKiller === false));
  p.room.send("stealth");
  p.room.send("steal", { targetId: p.bots()[0]!.sessionId });
  await p.until(() => p.got.some((m) => m.type === "notice" && /살인마만/.test(m.data.text)), "거절");
  await p.leave();
});

test("살인마 튜토리얼: 살해·증거인멸·씻기·훔치기·넘기기·지도·정전·은신을 직접 해야 끝난다", async () => {
  const p = await practice("killer");
  await p.at("weapon");
  assert.ok(p.got.some((m) => m.type === "identity" && m.data.isKiller === true));
  p.goTarget();
  p.room.send("farm", { spotId: "f-1-101" });
  await p.at("kill");
  p.goTarget();
  const first = [...p.state.npcs.values()].find((n) => n.isAlive)!;
  p.use("knife", "npc", first.id);
  await p.at("wipe");
  assert.equal(p.me().hasBlood, true);
  p.use("evidence_bag", "corpse", [...p.state.corpses.keys()][0]!);
  await p.at("wash");
  p.goTarget();
  p.room.send("sink");
  await p.at("steal");
  const bot = p.bots().find((b) => b.inventory.length > 0)!;
  p.place(bot.floor as FloorId, bot.x + 30, bot.y);
  p.room.send("steal", { targetId: bot.sessionId });
  await p.at("give");
  const knife = p.me().inventory.find((s) => s.itemId === "knife")!;
  p.room.send("give", { targetId: bot.sessionId, slotUid: knife.uid });
  await p.at("radar");
  assert.ok(bot.inventory.some((s) => s.itemId === "knife"));
  p.room.send("radar", { on: true });
  await p.at("blackout");
  assert.equal(p.guide().target!.floor, "FLOOR_1", "먼저 엘리베이터로 안내한다");
  p.place("ROOFTOP", 1780, 88);
  p.room.send("fuse");
  await p.at("silent");
  p.goTarget();
  const second = [...p.state.npcs.values()].find((n) => n.isAlive)!;
  p.use("rope", "npc", second.id);
  await p.at("stealth");
  p.room.send("stealth");
  await p.until(() => p.guide().done, "완료");
  await p.leave();
});

test("건너뛰기만 눌러도 막히지 않고 끝까지 간다", async () => {
  for (const role of ["citizen", "killer"] as const) {
    const p = await practice(role);
    for (const step of TUTORIAL_STEPS[role]) {
      await p.at(step.id);
      p.room.send("tutorialSkip");
    }
    await p.until(() => p.guide().done, `${role} 완료`);
    await p.leave();
  }
});

test("건너뛰어도 다음 단계에 필요한 것이 준비되어 있다", async () => {
  const p = await practice("killer");
  for (const id of ["weapon", "kill"]) {
    await p.at(id);
    p.room.send("tutorialSkip");
  }
  await p.at("wipe");
  assert.equal(p.state.corpses.size, 1);
  assert.ok(p.me().inventory.some((s) => s.itemId === "evidence_bag"));
  await p.leave();
});

test("필요한 물건을 버리면 다시 준다", async () => {
  const p = await practice("killer");
  await p.at("weapon");
  p.room.send("tutorialSkip");
  await p.at("kill");
  await p.until(() => p.me().inventory.some((s) => s.itemId === "knife"), "식칼 지급");
  p.me().inventory.clear();
  await p.until(() => p.me().inventory.some((s) => s.itemId === "knife"), "식칼 재지급");
  await p.leave();
});

test("연습 중에는 살인마를 포기할 수 없다", async () => {
  const p = await practice("killer");
  await p.at("weapon");
  p.room.send("forfeitKiller", {});
  await p.until(() => p.got.some((m) => m.type === "notice" && /포기/.test(m.data.text)), "답");
  assert.ok(!p.got.some((m) => m.type === "identity" && m.data.isKiller === false), "역할이 바뀌지 않는다");
  await p.leave();
});

/** 건너뛰기로 이 단계까지 간다 */
async function skipTo(p: Practice, role: TutorialRole, id: string) {
  for (const step of TUTORIAL_STEPS[role]) {
    await p.at(step.id);
    if (step.id === id) return;
    p.room.send("tutorialSkip");
  }
}

test("추리 소집 단계 전에는 추리대를 눌러도 투표가 시작되지 않고, 몸상태를 볼 수 있다", async () => {
  const p = await practice("citizen");
  await skipTo(p, "citizen", "body");
  p.place("FLOOR_1", 1200, 825);
  p.room.send("callDeduction");
  await p.until(() => p.got.some((m) => m.type === "notice" && /아직/.test(m.data.text)), "거절 안내");
  assert.equal(p.state.phase, "PLAYING");
  p.place("FLOOR_1", 1130, 700);
  p.room.send("bodyCheck", { targetId: "tutorial-a" });
  await p.at("call");
  p.goTarget();
  p.room.send("callDeduction");
  await p.at("vote");
  await p.leave();
});

test("살인마 연습에서는 추리대로 게임이 끝나지 않는다", async () => {
  const p = await practice("killer");
  await skipTo(p, "killer", "steal");
  p.place("FLOOR_1", 1200, 825);
  p.room.send("callDeduction");
  await p.until(() => p.got.some((m) => m.type === "notice" && /추리/.test(m.data.text)), "답");
  assert.equal(p.state.phase, "PLAYING");
  await p.leave();
});

test("살인마 연습에서는 연습 상대를 살해할 수 없다 (훔치기·넘기기를 할 상대가 없어진다)", async () => {
  const p = await practice("killer");
  await skipTo(p, "killer", "kill");
  p.place("FLOOR_1", 1130, 700);
  await p.until(() => p.me().inventory.some((s) => s.itemId === "knife"), "식칼");
  p.use("knife", "player", "tutorial-a");
  await p.until(() => p.got.some((m) => m.type === "notice" && /연습 상대|살해했습니다/.test(m.data.text)), "답");
  assert.equal(p.state.players.get("tutorial-a")!.isAlive, true);
  assert.equal(p.guide().index, 1);
  await p.leave();
});

test("혼자 하는 방이라 다른 사람이 코드로 들어올 수 없다", async () => {
  const p = await practice("citizen");
  await p.at("move");
  const other = new Client(`http://127.0.0.1:${PORT}`);
  await assert.rejects(other.join("game", { code: p.code, nickname: "손님" }));
  await assert.rejects(other.join("tutorial", { code: p.code, nickname: "손님" }));
  await p.leave();
});

test("5분이 지나도, 1:1이어도 끝나지 않는다", async () => {
  const p = await practice("citizen");
  await p.at("move");
  assert.equal(p.state.phaseEndsAt, 0);
  p.state.players.delete("tutorial-b"); // 범인이 아닌 쪽
  await wait(200);
  assert.equal(p.state.phase, "PLAYING");
  await p.leave();
});

test("연결이 끊겼다 돌아오면 하던 단계를 다시 알려 준다", async () => {
  const p = await practice("citizen");
  await p.at("move");
  p.goTarget();
  await p.at("farm");
  const before = p.got.filter((m) => m.type === "tutorial").length;
  Object.assign(p.room.reconnection, { enabled: true, minDelay: 200, maxDelay: 300 });
  (p.room.connection as unknown as { transport: { ws: { close: (code?: number) => void } } }).transport.ws.close(4010);
  await p.until(() => p.got.filter((m) => m.type === "tutorial").length > before, "다시 안내");
  assert.equal(p.guide().index, 1);
  await p.leave();
});
