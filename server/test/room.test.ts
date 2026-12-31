import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Client, type Room } from "@colyseus/sdk";
import { Server, matchMaker } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { makeRoomCode } from "@mystery/shared";
import { GameRoom, RECONNECT_GRACE_SEC } from "../src/rooms/GameRoom";
import { give, insideRoom } from "./helpers";

/** 실제 서버를 띄우고 SDK 로 접속하는 통합 테스트 */
const PORT = 21000 + Math.floor(Math.random() * 20000);
let server: Server;

before(async () => {
  server = new Server({ transport: new WebSocketTransport({}), greet: false });
  server.define("game", GameRoom).filterBy(["code"]);
  await server.listen(PORT);
});
after(async () => {
  await server.gracefullyShutdown(false);
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(check: () => boolean, label: string, ms = 4000) {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`시간 초과: ${label}`);
    await wait(20);
  }
}

interface Seat {
  room: Room;
  got: Array<{ type: string; data: any }>;
}

async function openRoom(n: number) {
  const code = makeRoomCode();
  const seats: Seat[] = [];
  for (let i = 0; i < n; i += 1) {
    const client = new Client(`http://127.0.0.1:${PORT}`);
    const options = { code, nickname: `사람${i}` };
    const room: Room = i === 0 ? await client.create("game", options) : await client.join("game", options);
    room.reconnection.minUptime = 0;
    const got: Seat["got"] = [];
    room.onMessage("*", (type, data) => got.push({ type: String(type), data }));
    seats.push({ room, got });
  }
  const local = matchMaker.getLocalRoomById(seats[0]!.room.roomId) as unknown as GameRoom;
  return { seats, local };
}
/** 네트워크가 끊긴 것처럼 소켓만 닫는다 */
function dropSocket(seat: Seat, reconnect: boolean) {
  seat.room.reconnection.enabled = reconnect;
  if (reconnect) Object.assign(seat.room.reconnection, { minDelay: 200, maxDelay: 300 });
  (seat.room.connection as unknown as { transport: { ws: { close: (code?: number) => void } } }).transport.ws.close(4010);
}
const closeAll = (seats: Seat[]) => Promise.all(seats.map((s) => s.room.leave().catch(() => 0)));

test("재접속 유예는 30초다", () => assert.equal(RECONNECT_GRACE_SEC, 30));

test("게임 중 끊긴 살인마가 돌아오면 게임이 이어지고 역할을 다시 받는다", async () => {
  const { seats, local } = await openRoom(3);
  seats[0]!.room.send("start");
  await until(() => seats.some((s) => s.got.some((m) => m.type === "identity" && m.data.isKiller)), "역할 통보", 6000);
  const killer = seats.find((s) => s.got.some((m) => m.type === "identity" && m.data.isKiller))!;
  const id = killer.room.sessionId;
  const bag = [...local.state.players.get(id)!.inventory].map((s) => s.itemId);
  killer.got.length = 0;
  dropSocket(killer, true);
  await until(() => local.state.players.get(id)?.connected === false, "끊김 표시");
  assert.equal(local.state.phase, "PLAYING");
  await until(() => local.state.players.get(id)?.connected === true, "재접속");
  await until(() => killer.got.some((m) => m.type === "identity"), "역할 다시 받기");
  assert.equal(killer.got.find((m) => m.type === "identity")!.data.isKiller, true);
  assert.equal(local.state.phase, "PLAYING");
  const mine = (killer.room.state as any).players.get(id);
  assert.deepEqual([...mine.inventory].map((s: any) => s.itemId), bag);
  await closeAll(seats);
});

test("유예 시간이 지나도 살인마가 안 돌아오면 시민이 이긴다", async () => {
  const { seats, local } = await openRoom(3);
  local.reconnectGraceSec = 0.4;
  seats[0]!.room.send("start");
  await until(() => seats.some((s) => s.got.some((m) => m.type === "identity" && m.data.isKiller)), "역할 통보", 6000);
  const killer = seats.find((s) => s.got.some((m) => m.type === "identity" && m.data.isKiller))!;
  dropSocket(killer, false);
  await wait(150);
  assert.equal(local.state.phase, "PLAYING");
  await until(() => local.state.phase === "RESULT", "시민 승리");
  assert.equal(local.state.winner, "CITIZEN");
  await closeAll(seats.filter((s) => s !== killer));
});

test("직접 나가기는 유예 없이 바로 처리한다", async () => {
  const { seats, local } = await openRoom(2);
  await seats[1]!.room.leave();
  await until(() => local.state.players.size === 1, "퇴장", 1500);
  await closeAll([seats[0]!]);
});

test("강퇴된 사람은 유예 없이 나가고 재접속하지 못한다", async () => {
  const { seats, local } = await openRoom(2);
  seats[0]!.room.send("kick", { sessionId: seats[1]!.room.sessionId });
  await until(() => local.state.players.size === 1, "강퇴", 1500);
  await wait(500);
  assert.equal(local.state.players.size, 1);
  await closeAll([seats[0]!]);
});

test("끊긴 사람도 방장이 로비에서 내보낼 수 있다", async () => {
  const { seats, local } = await openRoom(2);
  const id = seats[1]!.room.sessionId;
  dropSocket(seats[1]!, false);
  await until(() => local.state.players.get(id)?.connected === false, "끊김 표시");
  seats[0]!.room.send("kick", { sessionId: id });
  await until(() => local.state.players.size === 1, "강퇴", 1500);
  await closeAll([seats[0]!]);
});

test("채팅을 도배하면 5개까지만 전달되고 안내를 받는다", async () => {
  const { seats } = await openRoom(2);
  for (let i = 0; i < 20; i += 1) seats[1]!.room.send("chat", { text: `도배 ${i}` });
  await until(() => seats[1]!.got.some((m) => m.type === "notice" && /너무 빨리/.test(m.data.text)), "도배 안내");
  await wait(200);
  const heard = seats[0]!.got.filter((m) => m.type === "chat" && /도배/.test(m.data.text)).length;
  assert.equal(heard, 5);
  await closeAll(seats);
});

test("시각 맞추기 요청에 서버 시각을 돌려준다", async () => {
  const { seats } = await openRoom(1);
  seats[0]!.room.send("clock", { sentAt: 123 });
  await until(() => seats[0]!.got.some((m) => m.type === "clock"), "시각 응답");
  const { data } = seats[0]!.got.find((m) => m.type === "clock")!;
  assert.equal(data.sentAt, 123);
  assert.ok(Math.abs(data.serverAt - Date.now()) < 2000);
  await closeAll(seats);
});

test("다른 사람의 직업·가방과 시야 밖 위치는 클라이언트로 보내지 않는다", async () => {
  const { seats, local } = await openRoom(2);
  seats[0]!.room.send("start");
  await until(() => local.state.phase === "PLAYING", "시작");
  const [me, other] = seats.map((s) => local.state.players.get(s.room.sessionId)!);
  Object.assign(other!, { floor: "FLOOR_4", x: 300, y: 750 });
  Object.assign(me!, { floor: "FLOOR_1", x: 1200, y: 750 });
  await wait(400);
  const seen = (seats[0]!.room.state as any).players.get(other!.sessionId);
  assert.ok(!seen.job, "직업 노출");
  assert.ok(!seen.inventory || seen.inventory.length === 0, "가방 노출");
  assert.equal(typeof seen.x === "number" && seen.x === 300, false, "위치 노출");
  await closeAll(seats);
});

test("끊긴 사람이 있으면 돌아올 때까지 게임을 시작하지 않는다", async () => {
  const { seats, local } = await openRoom(3);
  dropSocket(seats[2]!, false);
  await until(() => local.state.players.get(seats[2]!.room.sessionId)?.connected === false, "끊김 표시");
  seats[0]!.room.send("start");
  await until(() => seats[0]!.got.some((m) => m.type === "notice" && /연결이 끊긴/.test(m.data.text)), "안내", 1500);
  assert.equal(local.state.phase, "LOBBY");
  await closeAll(seats.slice(0, 2));
});

test("끊긴 동안 나간 사람은 돌아온 뒤 화면에 남지 않고, 위치는 서버 것을 따른다", async () => {
  const { seats, local } = await openRoom(3);
  await wait(200);
  const back = seats[1]!;
  const id = back.room.sessionId;
  const warp = local.state.players.get(id)!.warp;
  dropSocket(back, true);
  await until(() => local.state.players.get(id)?.connected === false, "끊김 표시");
  const gone = seats[2]!.room.sessionId;
  await seats[2]!.room.leave();
  await until(() => local.state.players.get(id)?.connected === true, "재접속");
  await wait(300);
  const view = back.room.state as any;
  assert.equal(view.players.has(gone), false);
  assert.equal(view.players.size, 2);
  assert.ok(view.players.get(id).warp > warp, "위치 다시 맞추기");
  await closeAll(seats.slice(0, 2));
});

test("재접속이 끝나기 전에 또 끊겨도 자리를 지킨다", async () => {
  const { seats, local } = await openRoom(3);
  seats[0]!.room.send("start");
  await until(() => local.state.phase === "PLAYING", "시작");
  const id = seats[1]!.room.sessionId;
  const token = seats[1]!.room.reconnectionToken;
  dropSocket(seats[1]!, false);
  await until(() => local.state.players.get(id)?.connected === false, "끊김 표시");

  // 서버에는 돌아왔지만 확인 응답을 보내기 전에 끊긴 접속을 흉내 낸다 (그래서 새 표도 받지 못했다)
  const [roomId, key] = token.split(":");
  const reply = await fetch(`http://127.0.0.1:${PORT}/matchmake/reconnect/${roomId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reconnectionToken: key }),
  });
  const { processId } = (await reply.json()) as { processId: string };
  const half = new WebSocket(`ws://127.0.0.1:${PORT}/${processId}/${roomId}?sessionId=${id}&reconnectionToken=${key}`);
  await until(() => local.state.players.get(id)?.connected === true, "반쯤 재접속");
  half.close();
  await until(() => local.state.players.get(id)?.connected !== true, "다시 끊김");
  await wait(100);
  assert.ok(local.state.players.has(id), "유예 없이 내보냈다");

  const back = await new Client(`http://127.0.0.1:${PORT}`).reconnect(token);
  await until(() => local.state.players.get(id)?.connected === true, "재접속");
  assert.equal(local.state.phase, "PLAYING");
  await back.leave();
  await closeAll([seats[0]!, seats[2]!]);
});

test("로비에서 묻은 흙·먼지는 게임을 시작할 때 지워진다", async () => {
  const { seats, local } = await openRoom(2);
  const me = local.state.players.get(seats[1]!.room.sessionId)!;
  me.floor = "OUTDOOR";
  await until(() => me.hasMud, "흙 묻기");
  me.floor = "FLOOR_1";
  me.hasDust = true;
  let atStart: boolean[] | null = null;
  const lock = local.lock.bind(local);
  // 시작 처리가 끝나는 순간의 상태를 본다 (야외에서 시작하면 바로 다시 묻는 것이 정상)
  local.lock = () => {
    atStart = [me.hasMud, me.hasDust];
    return lock();
  };
  seats[0]!.room.send("start");
  await until(() => atStart !== null, "시작");
  assert.deepEqual(atStart, [false, false]);
  await closeAll(seats);
});

test("누가 나간 뒤 들어온 사람은 남은 사람과 색도 자리도 겹치지 않는다", async () => {
  const { seats, local } = await openRoom(3);
  await seats[0]!.room.leave();
  await until(() => local.state.players.size === 2, "퇴장");
  const late = await new Client(`http://127.0.0.1:${PORT}`).join("game", { code: local.state.roomCode, nickname: "늦은이" });
  await until(() => local.state.players.size === 3, "입장");
  const all = [...local.state.players.values()];
  assert.equal(new Set(all.map((p) => p.color)).size, 3);
  assert.equal(new Set(all.map((p) => `${p.x},${p.y}`)).size, 3);
  await late.leave();
  await closeAll(seats.slice(1));
});

test("원격폭탄 리모컨을 버리면 폭탄이 해제되고 방 경고가 사라진다", async () => {
  const { seats, local } = await openRoom(3);
  seats[0]!.room.send("start");
  await until(() => seats.some((s) => s.got.some((m) => m.type === "identity" && m.data.isKiller)), "역할 통보", 6000);
  const killer = seats.find((s) => s.got.some((m) => m.type === "identity" && m.data.isKiller))!;
  const me = local.state.players.get(killer.room.sessionId)!;
  Object.assign(me, { floor: "FLOOR_1" }, insideRoom("FLOOR_1"));
  me.inventory.clear();
  const slot = give(me, "remote_bomb");
  killer.room.send("useItem", { slotUid: slot.uid, targetType: "none", targetId: "" });
  await until(() => local.state.bombRooms.size === 1, "설치");
  await wait(150);
  assert.equal(local.state.bombRooms.size, 1, "리모컨을 들고 있으면 그대로다");
  const bin = [...local.state.trashBins.values()].find((b) => b.floor === "FLOOR_1")!;
  me.x = bin.x;
  me.y = bin.y;
  killer.got.length = 0;
  killer.room.send("trashDrop", { binId: bin.id, slotUid: slot.uid });
  await until(() => me.inventory.length === 0, "버리기");
  await until(() => local.state.bombRooms.size === 0, "경고 해제", 1500);
  await until(() => killer.got.some((m) => m.type === "myBomb" && m.data.bomb === null), "살인마에게 알림", 1500);
  await closeAll(seats);
});
