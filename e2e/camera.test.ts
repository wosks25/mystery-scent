import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Tester, startAll, startMatch, stopAll } from "./harness";

/** 감시카메라: 설치 → 다른 사람은 붉은 점만 → Z 로 실시간 보기(제자리 고정) → 회수 */
before(startAll, { timeout: 60_000 });
after(stopAll);

test("카메라를 깔고 Z 로 다른 층을 실시간으로 본 뒤 돌아와 회수한다", { timeout: 60_000 }, async () => {
  const match = await startMatch(await Promise.all([Tester.open("PC1"), Tester.open("PC2"), Tester.open("PC3")]));
  const owner = match.citizens[0]!;
  const walker = match.citizens[1]!;
  await match.place(walker, "FLOOR_2", 1300, 750);
  await match.place(match.killer, "FLOOR_4", 1200, 750);
  await match.place(owner, "FLOOR_2", 1200, 750);
  await match.setBag(owner, ["camera"]);
  await owner.press("1");
  await owner.press("Space");
  await owner.sees("감시카메라 보기 (1) [Z]");
  await walker.until("붉은 점", (s) => s.room!.cameraLights.some((l) => l.inSight));
  assert.equal(await walker.page.getByText("감시카메라 보기").count(), 0);

  await match.place(owner, "FLOOR_3", 1200, 750);
  const walkerId = (await walker.state()).sessionId;
  const seen = (s: Awaited<ReturnType<Tester["state"]>>) => s.room!.players.find((p) => p.sessionId === walkerId)!;
  await owner.until("3층에서는 안 보임", (s) => !seen(s).inSight);
  await owner.press("z");
  await owner.sees(/감시카메라 1\/1 · .*2층/);
  await owner.until("카메라로 보임", (s) => seen(s).inSight);
  await match.place(walker, "FLOOR_2", 1100, 750);
  await owner.until("실시간으로 움직임", (s) => seen(s).x === 1100);

  // 보는 동안에는 방향키를 눌러도 몸이 제자리에 있다
  const me = match.room.state.players.get((await owner.state()).sessionId)!;
  const was = [me.floor, me.x, me.y];
  await owner.page.keyboard.down("d");
  await owner.page.waitForTimeout(600);
  await owner.page.keyboard.up("d");
  assert.deepEqual([me.floor, me.x, me.y], was);

  await owner.press("z");
  await owner.sees("감시카메라 보기 (1) [Z]");
  await owner.until("내 시야로 복귀", (s) => !seen(s).inSight);
  await owner.page.keyboard.down("d");
  await owner.until("다시 움직임", (s) => s.me!.x > 1210);
  await owner.page.keyboard.up("d");

  await match.place(owner, "FLOOR_2", 1200, 760);
  await owner.sees(/E · 감시카메라 회수/);
  await owner.press("e");
  await owner.until("회수", (s) => s.me!.inventory.some((slot) => slot.itemId === "camera"));
  await walker.until("붉은 점 사라짐", (s) => s.room!.cameraLights.length === 0);
  assert.deepEqual(match.testers.flatMap((t) => t.errors), []);
  await match.end();
});
