import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { LANDMARKS, MAPS } from "@mystery/shared";
import { Tester, startAll, startMatch, stopAll, type Match } from "./harness";

/** 진짜 브라우저 3개(PC 2 + 휴대폰 화면 1)로 하는 시험. 실행: npm run test:play */
before(startAll, { timeout: 60_000 });
after(stopAll);

async function threePlayers(): Promise<Match> {
  return startMatch(await Promise.all([
    Tester.open("PC1"),
    Tester.open("PC2"),
    // 시계가 2분 빠른 휴대폰
    Tester.open("휴대폰", { phone: true, clockAheadMs: 120_000 }),
  ]));
}

function noErrors(match: Match) {
  assert.deepEqual(match.testers.flatMap((t) => t.errors.map((e) => `${t.name}: ${e}`)), []);
}

/** 화면 위쪽 "첫 살인 제한 4:42" 를 초로 */
async function firstKillLeft(tester: Tester): Promise<number> {
  const text = await tester.page.locator("header").innerText();
  const found = /첫 살인[^\d]*(\d+):(\d\d)/.exec(text);
  assert.ok(found, `${tester.name} 화면에 첫 살인 시간이 없음: ${text}`);
  return Number(found[1]) * 60 + Number(found[2]);
}

/** 2층 복도에서 살인마가 방망이로 NPC를 죽인다 (Space). 목격자는 옆에 서 있다. */
async function killNpc(match: Match, witness: Tester) {
  const npc = [...match.room.state.npcs.values()].find((n) => !n.patrol)!;
  Object.assign(npc, { floor: "FLOOR_2", x: 1240, y: 750 });
  await match.place(match.killer, "FLOOR_2", 1200, 750);
  await match.place(witness, "FLOOR_2", 1100, 750);
  await match.setBag(match.killer, ["baseball_bat"]);
  await match.killer.until("NPC 보임", (s) => s.room!.npcs.some((n) => n.id === npc.id && n.inSight && n.x === 1240));
  await match.killer.press("Space");
  await witness.until("사망 수 1", (s) => s.room!.deathCount === 1);
}

test("시계가 틀린 휴대폰도 남은 시간이 같고, 끊기거나 새로고침해도 역할과 가방 그대로 이어서 한다", { timeout: 60_000 }, async () => {
  const match = await threePlayers();
  const [host, guest, phone] = match.testers as [Tester, Tester, Tester];
  const [a, b] = await Promise.all([firstKillLeft(host), firstKillLeft(phone)]);
  assert.ok(Math.abs(a - b) <= 1, `PC ${a}초 / 휴대폰 ${b}초`);

  const bagOf = (s: Awaited<ReturnType<Tester["state"]>>) => s.me!.inventory.map((slot) => slot.uid).join();
  const was = await guest.state();
  const same = (s: typeof was) => s.isKiller === was.isKiller && Boolean(s.me) && bagOf(s) === bagOf(was) && s.room?.phase === "PLAYING";

  guest.goOffline();
  await guest.sees(/다시 연결하는 중/);
  await host.until("끊김 표시", (s) => s.room!.players.some((p) => p.sessionId === was.sessionId && !p.connected));
  assert.equal(match.room.state.phase, "PLAYING");
  guest.goOnline();
  await host.until("재접속", (s) => s.room!.players.every((p) => p.connected), 15_000);
  await guest.until("역할·가방 유지", same);

  await guest.page.reload();
  await guest.until("새로고침 뒤 역할·가방 유지", same, 15_000);
  noErrors(match);
  await match.end();
});

test("살인 뒤 C 로 은신하면 옆 사람에게 안 보이고, 다시 누르면 보인다", { timeout: 60_000 }, async () => {
  const match = await threePlayers();
  const witness = match.citizens[0]!;
  await killNpc(match, witness);
  const killerId = (await match.killer.state()).sessionId;
  const visible = (s: Awaited<ReturnType<Tester["state"]>>) => s.room!.players.some((p) => p.sessionId === killerId && p.inSight);
  await witness.until("은신 전에는 보임", visible);

  await match.killer.sees(/은신하기 \[C\]/);
  await match.killer.press("c");
  await match.killer.sees(/은신 중 \d+초/);
  await witness.until("은신하면 안 보임", (s) => !visible(s));

  await match.killer.press("c");
  await witness.until("해제하면 보임", visible);
  noErrors(match);
  await match.end();
});

test("추리대에 모여 투표창에서 살인마를 지목하면 시민이 이긴다", { timeout: 60_000 }, async () => {
  const match = await threePlayers();
  const [caller] = match.citizens as [Tester, Tester];
  await killNpc(match, caller);

  const table = LANDMARKS.find((mark) => mark.id === MAPS.MANSION.deduction)!;
  for (const [i, tester] of match.testers.entries()) await match.place(tester, table.floor, table.x - 50 + i * 50, table.y + 60);
  await match.place(caller, table.floor, table.x, table.y + 50);
  // E 안내는 화면이 가까운 물건을 찾은 뒤에 뜬다
  await caller.sees(/추리대/);
  await caller.press("e");
  await Promise.all(match.testers.map((t) => t.until("투표 시작", (s) => s.room!.phase === "DEDUCTION")));

  const vote = (from: Tester, to: Tester) => from.page.getByRole("button", { name: `닉네임 · ${to.name}` }).click();
  await vote(match.killer, caller);
  for (const citizen of match.citizens) await vote(citizen, match.killer);
  await Promise.all(match.testers.map((t) => t.sees("시민 승리")));
  const { room } = await caller.state();
  assert.equal(room!.winner, "CITIZEN");
  assert.match(room!.resultText, /추리 성공/);
  noErrors(match);
  await match.end();
});
