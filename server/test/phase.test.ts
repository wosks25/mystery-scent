import assert from "node:assert/strict";
import { test } from "node:test";
import { killEntity } from "../src/systems/CorpseSystem";
import { DEDUCTION_MS, NO_KILL_LIMIT_MS, castVote, checkWin, killWinDeathsFor } from "../src/systems/PhaseSystem";
import { NOW, makeGame } from "./helpers";

function kill(game: ReturnType<typeof makeGame>, i: number) {
  killEntity(game.state, { kind: "player", player: game.player(i), name: `p${i}` }, "rope", false, NOW, game.player(0));
}

test("죽은 플레이어가 나가도 사망 수는 줄지 않는다", () => {
  const game = makeGame(8);
  for (const i of [1, 2, 3, 4]) kill(game, i);
  checkWin(game.ctx, NOW);
  game.state.players.delete("p1");
  game.state.players.delete("p2");
  checkWin(game.ctx, NOW);
  assert.equal(game.state.deathCount, 4);
});

test("나간 유령의 죽음도 살인마 승리 조건에 들어간다", () => {
  const game = makeGame(10);
  for (const i of [1, 2, 3, 4, 5, 6]) kill(game, i);
  game.state.players.delete("p1");
  kill(game, 7);
  checkWin(game.ctx, NOW);
  assert.equal(game.state.winner, "KILLER");
});

test("3명으로 시작한 판에서 한 명이 나가 1:1이 되면 살인마가 이긴다", () => {
  const game = makeGame(3);
  game.state.players.delete("p2");
  checkWin(game.ctx, NOW);
  assert.equal(game.state.winner, "KILLER");
});

test("2명으로 시작한 판은 1:1이어도 계속된다", () => {
  const game = makeGame(2);
  checkWin(game.ctx, NOW);
  assert.equal(game.state.phase, "PLAYING");
});

test("투표하지 않은 사람이 나가면 남은 전원의 투표로 바로 판정한다", () => {
  const game = makeGame(5);
  game.state.phase = "DEDUCTION";
  game.state.phaseEndsAt = NOW + DEDUCTION_MS;
  castVote(game.ctx, game.player(0), "p1", NOW);
  for (const i of [1, 2, 3]) castVote(game.ctx, game.player(i), "p0", NOW);
  assert.equal(game.state.phase, "DEDUCTION");
  game.state.players.delete("p4");
  checkWin(game.ctx, NOW);
  assert.equal(game.state.winner, "CITIZEN");
});

test("나간 사람을 지목한 표는 무효가 되어 다시 투표할 수 있다", () => {
  const game = makeGame(5);
  game.state.phase = "DEDUCTION";
  game.state.phaseEndsAt = NOW + DEDUCTION_MS;
  for (const i of [0, 1, 2, 3]) castVote(game.ctx, game.player(i), "p4", NOW);
  game.state.players.delete("p4");
  checkWin(game.ctx, NOW);
  assert.equal(game.state.phase, "DEDUCTION");
  assert.equal(game.state.votesCast, 0);
});

test("동점 투표는 살인마 승리다", () => {
  const game = makeGame(4);
  game.state.phase = "DEDUCTION";
  game.state.phaseEndsAt = NOW + DEDUCTION_MS;
  castVote(game.ctx, game.player(0), "p1", NOW);
  castVote(game.ctx, game.player(1), "p0", NOW);
  castVote(game.ctx, game.player(2), "p0", NOW);
  castVote(game.ctx, game.player(3), "p1", NOW);
  assert.equal(game.state.winner, "KILLER");
});

test("5분 안에 첫 살인이 없으면 시민이 이긴다", () => {
  const game = makeGame(4);
  game.state.phaseEndsAt = NOW + NO_KILL_LIMIT_MS;
  checkWin(game.ctx, NOW + NO_KILL_LIMIT_MS - 1);
  assert.equal(game.state.phase, "PLAYING");
  checkWin(game.ctx, NOW + NO_KILL_LIMIT_MS);
  assert.equal(game.state.winner, "CITIZEN");
});

test("인원별 살인마 승리 사망 수", () => {
  assert.deepEqual([4, 5, 6, 7, 8, 10].map(killWinDeathsFor), [5, 5, 6, 6, 7, 7]);
});
