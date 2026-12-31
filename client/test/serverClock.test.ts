import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { observeClock, resetServerClock, serverNow } from "../src/bridge/serverClock";

beforeEach(() => resetServerClock());

test("측정 전에는 기기 시계를 그대로 쓴다", () => assert.equal(serverNow(5000), 5000));

test("기기 시계가 1분 빨라도 서버 시각을 돌려준다", () => {
  // 기기 160000 에 보내고 160100 에 받음, 서버는 가운데인 100050
  observeClock(160_000, 100_050, 160_100);
  assert.equal(serverNow(160_100), 100_100);
});

test("기기 시계가 느려도 맞춘다", () => {
  observeClock(40_000, 100_050, 40_100);
  assert.equal(serverNow(41_000), 101_000);
});

test("왕복이 짧은(정확한) 측정값을 우선한다", () => {
  observeClock(0, 1_050, 100);
  observeClock(1_000, 5_000, 3_000);
  assert.equal(serverNow(0), 1_000);
});

test("기기 시계를 도중에 바꾸면 새 값으로 따라간다", () => {
  for (let i = 0; i < 3; i += 1) observeClock(i * 1000, i * 1000 + 25, i * 1000 + 50);
  for (let i = 0; i < 5; i += 1) observeClock(600_000 + i * 1000, 5_000 + i * 1000 + 25, 600_000 + i * 1000 + 50);
  assert.equal(serverNow(610_000), 15_000);
});

test("잘못된 값은 무시한다", () => {
  observeClock(Number.NaN, 1, 2);
  observeClock(100, 1, 50);
  assert.equal(serverNow(7), 7);
});
