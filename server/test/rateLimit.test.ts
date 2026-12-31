import assert from "node:assert/strict";
import { test } from "node:test";
import { RateLimiter } from "../src/systems/RateLimitSystem";

test("채팅은 연달아 5번까지 되고 그다음은 막힌다", () => {
  const limiter = new RateLimiter();
  const sent = Array.from({ length: 8 }, () => limiter.allow("a", "chat", 1000));
  assert.deepEqual(sent, [true, true, true, true, true, false, false, false]);
});

test("잠시 기다리면 다시 채팅할 수 있다", () => {
  const limiter = new RateLimiter();
  for (let i = 0; i < 6; i += 1) limiter.allow("a", "chat", 1000);
  assert.equal(limiter.allow("a", "chat", 1100), false);
  assert.equal(limiter.allow("a", "chat", 2600), true);
});

test("한 사람이 도배해도 다른 사람과 다른 기능은 막히지 않는다", () => {
  const limiter = new RateLimiter();
  for (let i = 0; i < 20; i += 1) limiter.allow("a", "chat", 1000);
  assert.equal(limiter.allow("b", "chat", 1000), true);
  assert.equal(limiter.allow("a", "useItem", 1000), true);
});

test("정상 이동(초당 20번)은 막히지 않는다", () => {
  const limiter = new RateLimiter();
  for (let i = 0; i < 600; i += 1) assert.equal(limiter.allow("a", "pos", i * 50), true);
});

test("이동 메시지를 1초에 500번 보내면 대부분 버린다", () => {
  const limiter = new RateLimiter();
  let ok = 0;
  for (let i = 0; i < 500; i += 1) if (limiter.allow("a", "pos", i * 2)) ok += 1;
  assert.ok(ok < 200, `${ok}번 통과`);
});

test("막혔다는 안내는 2초에 한 번만 보낸다", () => {
  const limiter = new RateLimiter();
  assert.equal(limiter.shouldWarn("a", 1000), true);
  assert.equal(limiter.shouldWarn("a", 2000), false);
  assert.equal(limiter.shouldWarn("a", 3000), true);
});

test("나간 사람의 기록은 지운다", () => {
  const limiter = new RateLimiter();
  for (let i = 0; i < 6; i += 1) limiter.allow("a", "chat", 1000);
  limiter.forget("a");
  assert.equal(limiter.allow("a", "chat", 1000), true);
});
