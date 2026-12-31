import assert from "node:assert/strict";
import { test } from "node:test";
import { MAPS, PLAYER_RADIUS, lobbySpot, moveBody, type FloorId, type MapId } from "@mystery/shared";
import { hasPlantedBomb, plantDryIce, plantRemoteBomb, plantTimeBomb } from "../src/systems/BombSystem";
import { replyCoop, useFrisk } from "../src/systems/FriskSystem";
import { stepHazards } from "../src/systems/HazardSystem";
import { checkWin } from "../src/systems/PhaseSystem";
import { useMurderWeapon } from "../src/systems/WeaponSystem";
import { NOW, addNpc, give, insideRoom, makeGame } from "./helpers";

/** 5분이 1초 남은 판 */
function lastSecond() {
  const game = makeGame(4);
  game.state.phaseEndsAt = NOW + 1000;
  const step = (now: number) => {
    stepHazards({ state: game.state, now, poisons: game.ctx.poisons, bombs: game.ctx.bombs });
    checkWin(game.ctx, now);
  };
  return { ...game, step };
}

test("5분 직전에 넣은 독은 결과가 나올 때까지 기다린다", () => {
  const { state, ctx, player, step } = lastSecond();
  const npc = addNpc(state, "n", player(0).x + 20, player(0).y);
  const slot = give(player(0), "ttx");
  useMurderWeapon({ ctx, actor: player(0), slotUid: slot.uid, targetType: "npc", targetId: "n", now: NOW });
  step(NOW + 1500);
  assert.equal(state.phase, "PLAYING");
  step(NOW + 5000);
  assert.equal(npc.isAlive, false);
  assert.equal(state.phase, "PLAYING");
});

test("5분 직전의 시한폭탄·드라이아이스도 기다리고, 아무도 안 죽으면 시민이 이긴다", () => {
  for (const kind of ["bomb", "ice"] as const) {
    const { state, ctx, player, step } = lastSecond();
    Object.assign(player(0), insideRoom("FLOOR_1"));
    if (kind === "bomb") plantTimeBomb(state, ctx.bombs, player(0), NOW + 3000);
    else plantDryIce(ctx.bombs, player(0), NOW + 3000);
    player(0).floor = "FLOOR_2";
    step(NOW + 1500);
    assert.equal(state.phase, "PLAYING", kind);
    step(NOW + 3000);
    assert.equal(state.winner, "CITIZEN", kind);
  }
});

test("터뜨리지 않은 원격폭탄으로는 5분 제한을 미룰 수 없다", () => {
  const { state, ctx, player, step } = lastSecond();
  plantRemoteBomb(ctx.bombs, player(0));
  step(NOW + 1500);
  assert.equal(hasPlantedBomb(ctx.bombs, "p0"), true);
  assert.equal(state.winner, "CITIZEN");
});

/** p1(남성 경찰)이 p2(여성)에게 협조요청을 보낸 상태 */
function coopAsked() {
  const game = makeGame(4);
  const police = game.player(1);
  const target = game.player(2);
  police.job = "POLICE";
  target.gender = "FEMALE";
  give(target, "knife");
  useFrisk(game.ctx, police, give(police, "frisk"), "p2", NOW);
  assert.equal(game.ctx.coop.size, 1);
  const accept = () => replyCoop(game.ctx, target, true, NOW + 1000);
  return { police, target, accept };
}

test("협조요청을 수락하면 옆에 있는 경찰이 수색한다", () => {
  const { police, accept } = coopAsked();
  assert.ok(accept().out.some((m) => m.type === "friskResult"));
  assert.equal(police.inventory.length, 0);
});

test("상대가 죽거나, 경찰이 다른 층·먼 곳으로 가면 협조요청은 취소되고 몸수색 도구는 남는다", () => {
  const breakers: Array<(g: ReturnType<typeof coopAsked>) => void> = [
    (g) => { g.target.isAlive = false; },
    (g) => { g.police.floor = "FLOOR_3"; },
    (g) => { g.police.x += 600; },
  ];
  for (const spoil of breakers) {
    const g = coopAsked();
    spoil(g);
    const res = g.accept();
    assert.equal(res.out.some((m) => m.type === "friskResult"), false);
    assert.equal(g.police.inventory.length, 1);
    assert.ok(res.out.some((m) => m.to === "p1" && m.type === "notice"), "경찰에게도 알린다");
  }
});

test("로비 자리 10개는 서로 겹치지 않고 벽·가구에 끼지 않는다", () => {
  for (const id of Object.keys(MAPS) as MapId[]) {
    const spots = Array.from({ length: 10 }, (_, i) => lobbySpot(i, id));
    assert.equal(new Set(spots.map((s) => `${s.x},${s.y}`)).size, 10, id);
    for (const s of spots) {
      for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]] as const) {
        const to = moveBody(s.floor as FloorId, s.x, s.y, dx, dy, PLAYER_RADIUS, false, []);
        assert.deepEqual([to.x, to.y], [s.x + dx, s.y + dy], `${id} ${s.x},${s.y}`);
      }
    }
  }
});
