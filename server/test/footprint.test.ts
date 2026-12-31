import assert from "node:assert/strict";
import { test } from "node:test";
import { createFootprintLog, footprintsToSend, stepFootprints } from "../src/systems/FootprintSystem";
import { NOW, makeGame } from "./helpers";

/** p0 이 가로로 10걸음(걸음마다 40px) 걷는다. p1 은 보통 사람, p2 는 감식반. 마지막 걸음의 시각은 NOW. */
function walked(mark: "hasBlood" | "hasMud" | "isWet") {
  const { ctx, player } = makeGame(3);
  player(2).job = "FORENSIC";
  const walker = player(0);
  walker[mark] = true;
  const log = createFootprintLog();
  for (let i = 0; i <= 10; i += 1) {
    walker.x = 1000 + i * 40;
    stepFootprints(ctx, log, NOW - (10 - i));
  }
  const seen = (now: number, who: string) => {
    log.sentAt = 0;
    return footprintsToSend(ctx, log, now).find((m) => m.to === who)!.payload.prints;
  };
  return { ctx, log, seen };
}

test("피·흙·물 발자국은 1.5초 뒤 사라지고, 감식반은 90초까지 본다", () => {
  for (const mark of ["hasBlood", "hasMud", "isWet"] as const) {
    const { seen } = walked(mark);
    assert.equal(seen(NOW + 1400, "p1").length, 10, mark);
    assert.equal(seen(NOW + 1600, "p1").length, 0, mark);
    assert.equal(seen(NOW + 80_000, "p2").length, 10, mark);
    assert.equal(seen(NOW + 91_000, "p2").length, 0, mark);
  }
});

test("발자국은 1.5초 안에 여러 번 갱신된다", () => {
  const { ctx, log } = walked("hasMud");
  log.sentAt = 0;
  let sent = 0;
  for (let t = 0; t < 1500; t += 50) if (footprintsToSend(ctx, log, NOW + t).length > 0) sent += 1;
  assert.ok(sent >= 6, `${sent}번`);
});

test("앞 발자국이 사라져도 남은 발자국의 왼발·오른발 자리는 그대로다", () => {
  const { log, seen } = walked("hasMud");
  const before = seen(NOW, "p1").map(([x, y]) => `${x},${y}`);
  assert.equal(new Set(before.map((p) => p.split(",")[1])).size, 2, "좌우로 번갈아 찍힌다");
  log.prints.shift();
  assert.deepEqual(seen(NOW, "p1").map(([x, y]) => `${x},${y}`), before.slice(1));
});
