import assert from "node:assert/strict";
import { test } from "node:test";
import { KILL_COOLDOWN_MS, RUN_SPEED_MULT, STAMINA_MAX } from "@mystery/shared";
import { stepDrying } from "../src/systems/BodyStateSystem";
import { CLUSTER_WARN_MS, newClusterState, stepClusters } from "../src/systems/ClusterSystem";
import { killEntity } from "../src/systems/CorpseSystem";
import { reportCorpse } from "../src/systems/CorpsePinSystem";
import { assignProfiles } from "../src/systems/ProfileSystem";
import { markMoved, newStaminaState, runBoost, setRunWanted, stepStamina } from "../src/systems/StaminaSystem";
import { NOW, makeGame } from "./helpers";

test("달리면 스태미너가 줄고, 다 쓰면 지쳐서 젖고, 가득 찰 때까지 못 달린다", () => {
  const { ctx, player } = makeGame(2);
  const st = newStaminaState();
  const me = player(1);
  setRunWanted(st, me.sessionId, true);
  assert.equal(runBoost(st, me.sessionId, me.exhausted), RUN_SPEED_MULT);
  let now = NOW;
  let notices = 0;
  for (let i = 0; i < 20 * 10 && !me.exhausted; i += 1) {
    now += 50;
    markMoved(st, me.sessionId, now);
    notices += stepStamina(ctx, st, 0.05, now, () => false).length;
  }
  // 약 6초 달릴 수 있다
  assert.ok(now - NOW > 5_500 && now - NOW < 7_000);
  assert.equal(me.stamina, 0);
  assert.equal(me.exhausted, true);
  assert.equal(me.isWet, true);
  assert.equal(notices, 1);
  assert.equal(runBoost(st, me.sessionId, me.exhausted), 1);
  // 계속 Shift 를 눌러도 가득 찰 때까지는 못 달리고 회복만 한다
  for (let i = 0; i < 20 * 5; i += 1) {
    now += 50;
    markMoved(st, me.sessionId, now);
    stepStamina(ctx, st, 0.05, now, () => false);
  }
  assert.ok(me.stamina >= 45 && me.exhausted);
  setRunWanted(st, me.sessionId, false);
  for (let i = 0; i < 20 * 6; i += 1) {
    now += 50;
    markMoved(st, me.sessionId, now);
    stepStamina(ctx, st, 0.05, now, () => false);
  }
  assert.equal(me.stamina, STAMINA_MAX);
  assert.equal(me.exhausted, false);
});

test("땀·씻기로 젖은 옷은 80초면 마른다", () => {
  const { ctx, player } = makeGame(1);
  const me = player(0);
  me.isWet = true;
  ctx.wetLeft.set(me.sessionId, 80_000);
  for (let i = 0; i < 20 * 81; i += 1) stepDrying(ctx, 50);
  assert.equal(me.isWet, false);
});

test("신고: 피 안 묻게 멀리(시야 안)서도 신고된다", () => {
  const { ctx, state, player } = makeGame(3);
  const corpse = killEntity(state, { kind: "player", player: player(2), name: "피해자" }, "knife", true, NOW, player(0));
  const me = player(1);
  me.x = corpse.x + 250;
  me.y = corpse.y;
  const text = reportCorpse(ctx, me, corpse.id, NOW);
  assert.match(text, /신고했습니다/);
  assert.equal(state.corpsePins.get(corpse.id)?.reason, "report");
  assert.equal(me.hasBlood, false);
  assert.match(reportCorpse(ctx, me, corpse.id, NOW), /없습니다/);
});

test("생존자 2명이 10초 넘게 뭉쳐 있으면 살인마에게만 경고", () => {
  const { ctx, player } = makeGame(3);
  player(0).x = 100;
  player(1).x = 1200;
  player(2).x = 1260;
  const cs = newClusterState();
  let out = stepClusters(ctx, cs, NOW);
  assert.equal(out.length, 0);
  out = stepClusters(ctx, cs, NOW + CLUSTER_WARN_MS);
  assert.equal(out.length, 1);
  assert.equal(out[0]!.to, "p0");
  // 바로 다시 경고하지 않는다
  assert.equal(stepClusters(ctx, cs, NOW + CLUSTER_WARN_MS + 1000).length, 0);
});

test("주부는 배정되지 않고, 살인 쿨타임은 1분", () => {
  for (let i = 0; i < 30; i += 1) {
    const ids = Array.from({ length: 10 }, (_, k) => `s${k}`);
    assert.ok(assignProfiles(ids).every((p) => p.job !== "HOUSEWIFE"));
  }
  assert.equal(KILL_COOLDOWN_MS, 60_000);
});
