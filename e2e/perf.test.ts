import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Tester, startAll, startMatch, stopAll } from "./harness";

/** 바뀐 것이 없는데 매번 다시 그리는 일이 생기지 않는지 본다 (렉의 원인) */
before(startAll);
after(stopAll);

test("가만히 서 있으면 이름표를 다시 그리지 않는다", { timeout: 60_000 }, async () => {
  const a = await Tester.open("가");
  const b = await Tester.open("나");
  const match = await startMatch([a, b]);
  await match.place(a, "FLOOR_1", 1000, 900);
  await match.place(b, "FLOOR_1", 1080, 900);
  await a.until("옆 사람이 보임", (s) => s.room!.players.every((p) => p.inSight));
  await a.page.waitForTimeout(500);
  await a.page.evaluate(`(() => {
    window.__texts = 0;
    const proto = CanvasRenderingContext2D.prototype;
    const draw = proto.fillText;
    proto.fillText = function (...args) { window.__texts += 1; return draw.apply(this, args); };
  })()`);
  await a.page.waitForTimeout(2000);
  const count = await a.page.evaluate("window.__texts") as number;
  assert.ok(count < 10, `2초 동안 글자를 ${count}번 다시 그렸다`);
  await match.end();
});
