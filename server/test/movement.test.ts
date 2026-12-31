import assert from "node:assert/strict";
import { test } from "node:test";
import { ZONES } from "@mystery/shared";
import { applyClientPosition, type MoveBudget } from "../src/systems/PositionSystem";
import { NOW, makeGame } from "./helpers";

function mover() {
  const p = makeGame(1).player(0);
  const budgets = new Map<string, MoveBudget>();
  const move = (x: number, y: number, now: number, warp = p.warp) =>
    applyClientPosition({ player: p, msg: { x, y, floor: p.floor, warp }, now, budgets, riding: false, allowKillerRoom: false, blockers: [] });
  return { p, move };
}

test("순간이동 좌표를 보내도 속도 한도까지만 움직인다", () => {
  const { p, move } = mover();
  const x = p.x;
  move(x + 5000, p.y, NOW);
  assert.ok(p.x - x < 30, `이동 ${p.x - x}`);
});

test("예전 warp 번호의 위치는 무시한다", () => {
  const { p, move } = mover();
  const x = p.x;
  move(x + 5, p.y, NOW, p.warp - 1);
  assert.equal(p.x, x);
});

test("숫자가 아닌 좌표는 무시한다", () => {
  const { p, move } = mover();
  const { x, y } = p;
  move(Number.NaN, y, NOW);
  move(Number.POSITIVE_INFINITY, y, NOW);
  assert.deepEqual([p.x, p.y], [x, y]);
});

test("벽을 뚫고 지나갈 수 없다", () => {
  const { p, move } = mover();
  const wall = ZONES.FLOOR_1.walls.find((w) => w.w > 200 && w.y > 100 && w.y < 1400)!;
  p.x = wall.x + wall.w / 2;
  p.y = wall.y + wall.h + 40;
  for (let i = 0; i < 60; i += 1) move(p.x, wall.y - 60, NOW + i * 50);
  assert.ok(p.y > wall.y + wall.h, `y=${p.y}, 벽 아래쪽=${wall.y + wall.h}`);
});
