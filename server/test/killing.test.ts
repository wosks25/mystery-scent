import assert from "node:assert/strict";
import { test } from "node:test";
import { CLOSE_SHOT_RANGE, START_ITEM_COUNT, WEAPON_CLASS_ITEMS, gunBaseChance } from "@mystery/shared";
import { plantDryIce, plantRemoteBomb, plantTimeBomb } from "../src/systems/BombSystem";
import { clueFor, killEntity } from "../src/systems/CorpseSystem";
import { stepHazards } from "../src/systems/HazardSystem";
import { useOnCorpse } from "../src/systems/InvestigationSystem";
import { forfeitBlock } from "../src/systems/KillerSkillSystem";
import { grantStartingItems } from "../src/systems/ItemSystem";
import { useMurderWeapon } from "../src/systems/WeaponSystem";
import { NOW, addNpc, give, insideRoom, makeGame } from "./helpers";

function poison(game: ReturnType<typeof makeGame>, killAt: number) {
  game.ctx.poisons.set("player:p1", { targetType: "player", targetId: "p1", weaponId: "cyanide", killerId: "p0", killAt });
}
const step = (game: ReturnType<typeof makeGame>, now: number) => stepHazards({ state: game.state, now, poisons: game.ctx.poisons, bombs: game.ctx.bombs });

test("독은 게임 중에 시간이 되면 발현한다", () => {
  const game = makeGame(5);
  poison(game, NOW + 1000);
  step(game, NOW + 999);
  assert.equal(game.player(1).isAlive, true);
  step(game, NOW + 1000);
  assert.equal(game.player(1).isAlive, false);
});

test("추리 투표 중에는 독으로 죽지 않는다", () => {
  const game = makeGame(5);
  game.state.phase = "DEDUCTION";
  poison(game, NOW - 1);
  step(game, NOW);
  assert.equal(game.player(1).isAlive, true);
});

test("추리 투표 중에는 폭탄이 터져도 NPC와 플레이어가 죽지 않는다", () => {
  const game = makeGame(5);
  const at = insideRoom("FLOOR_1");
  Object.assign(game.player(0), at);
  Object.assign(game.player(1), at);
  const npc = addNpc(game.state, "npc", at.x, at.y);
  plantTimeBomb(game.state, game.ctx.bombs, game.player(0), NOW - 1);
  game.state.phase = "DEDUCTION";
  step(game, NOW);
  assert.equal(npc.isAlive, true);
  assert.equal(game.player(1).isAlive, true);
});

test("아무것도 하지 않은 살인마는 역할을 포기할 수 있다", () => {
  const game = makeGame(4);
  assert.equal(forfeitBlock(game.ctx, game.player(0)), null);
});

for (const [name, plant] of [
  ["시한폭탄", (g) => plantTimeBomb(g.state, g.ctx.bombs, g.player(0), NOW + 9000)],
  ["원격폭탄", (g) => plantRemoteBomb(g.ctx.bombs, g.player(0))],
  ["드라이아이스", (g) => plantDryIce(g.ctx.bombs, g.player(0), NOW + 9000)],
  ["독", (g) => poison(g, NOW + 9000)],
] as Array<[string, (g: ReturnType<typeof makeGame>) => unknown]>) {
  test(`${name}을(를) 쓴 뒤에는 살인마를 포기할 수 없다`, () => {
    const game = makeGame(4);
    plant(game);
    assert.notEqual(forfeitBlock(game.ctx, game.player(0)), null);
  });
}

test("시민은 살해도구를 쓸 수 없다", () => {
  const game = makeGame(4);
  const slot = give(game.player(1), "knife");
  const res = useMurderWeapon({ ctx: game.ctx, actor: game.player(1), slotUid: slot.uid, targetType: "player", targetId: "p2", now: NOW });
  assert.match(res.notice, /시민은/);
  assert.equal(game.player(2).isAlive, true);
});

test("군인은 근접·둔기·교살·가까운 총격으로 죽지 않는다", () => {
  for (const id of ["knife", "baseball_bat", "rope", "pistol", "rifle"] as const) {
    const game = makeGame(4);
    game.player(1).job = "SOLDIER";
    const slot = give(game.player(0), id);
    useMurderWeapon({ ctx: game.ctx, actor: game.player(0), slotUid: slot.uid, targetType: "player", targetId: "p1", now: NOW, rng: () => 0 });
    assert.equal(game.player(1).isAlive, true, id);
    assert.equal(game.player(0).inventory[0]?.usesLeft, slot.usesLeft, `${id} 횟수는 줄지 않는다`);
    assert.equal(game.ctx.killCooldown.size, 0, id);
  }
});

test("군인도 독과 저격에는 죽는다", () => {
  const poisoned = makeGame(4);
  poisoned.player(1).job = "SOLDIER";
  const dose = give(poisoned.player(0), "cyanide");
  useMurderWeapon({ ctx: poisoned.ctx, actor: poisoned.player(0), slotUid: dose.uid, targetType: "player", targetId: "p1", now: NOW });
  step(poisoned, NOW + 25_000);
  assert.equal(poisoned.player(1).isAlive, false);

  const sniped = makeGame(4);
  sniped.player(0).job = "POLICE";
  Object.assign(sniped.player(1), { job: "SOLDIER", x: sniped.player(0).x + CLOSE_SHOT_RANGE + 20 });
  const rifle = give(sniped.player(0), "rifle");
  const res = useMurderWeapon({ ctx: sniped.ctx, actor: sniped.player(0), slotUid: rifle.uid, targetType: "player", targetId: "p1", now: NOW, rng: () => 0 });
  assert.match(res.notice, /저격 성공/);
  assert.equal(sniped.player(1).isAlive, false);
});

test("여성의 기본 명중률은 일반 70%, 저격 30%다 (군인·경찰은 직업을 따른다)", () => {
  assert.equal(gunBaseChance("OFFICE_WORKER", true, false), 0.7);
  assert.equal(gunBaseChance("OFFICE_WORKER", true, true), 0.3);
  assert.equal(gunBaseChance("POLICE", true, true), 0.8);
});

test("의대생은 시체상태를 들고 시작한다", () => {
  const { player } = makeGame(1);
  player(0).job = "MED_STUDENT";
  grantStartingItems(player(0));
  assert.equal(player(0).inventory[0]!.itemId, "corpse_state");
});

test("살인마는 랜덤 도구 1칸 대신 근접 흉기 1개를 들고 시작한다", () => {
  for (let i = 0; i < 30; i += 1) {
    const { player } = makeGame(2);
    player(0).job = "OFFICE_WORKER";
    player(1).job = "OFFICE_WORKER";
    grantStartingItems(player(0), START_ITEM_COUNT, true);
    grantStartingItems(player(1), START_ITEM_COUNT, false);
    assert.equal(player(0).inventory.length, START_ITEM_COUNT);
    assert.equal(player(1).inventory.length, START_ITEM_COUNT);
    // 직업 확정 아이템 다음 칸이 근접 흉기
    assert.ok(WEAPON_CLASS_ITEMS.melee.includes(player(0).inventory[1]!.itemId as never));
  }
});

test("플레이어 살인 금지 방에서는 플레이어를 직접 죽일 수 없다", () => {
  const game = makeGame(4);
  game.state.playerKillMode = "FORBIDDEN";
  const slot = give(game.player(0), "knife");
  useMurderWeapon({ ctx: game.ctx, actor: game.player(0), slotUid: slot.uid, targetType: "player", targetId: "p1", now: NOW });
  assert.equal(game.player(1).isAlive, true);
});

test("증거인멸봉투는 단서만 지우고 피웅덩이는 남긴다", () => {
  const game = makeGame(4);
  const killer = game.player(0);
  const corpse = killEntity(game.state, { kind: "player", player: game.player(1), name: "피해자" }, "knife", true, NOW, killer);
  assert.equal(corpse.hasBloodPuddle, true);
  killer.x = corpse.x;
  killer.y = corpse.y;
  const bag = give(killer, "evidence_bag");
  useOnCorpse(game.ctx, killer, bag, corpse.id, NOW);
  assert.equal(corpse.hasBloodPuddle, true);
  assert.equal(clueFor(corpse.id)?.wiped, true);
  // 이미 지운 시체에 또 쓰면 봉투가 닳지 않는다
  const bag2 = give(killer, "evidence_bag");
  useOnCorpse(game.ctx, killer, bag2, corpse.id, NOW);
  assert.ok(killer.inventory.some((s) => s.uid === bag2.uid));
});

test("증거인멸봉투는 시체상태를 지우지만 독판별 결과는 남긴다 (의도된 규칙)", () => {
  const game = makeGame(4);
  const doctor = game.player(2);
  doctor.job = "DOCTOR";
  const corpse = killEntity(game.state, { kind: "player", player: game.player(1), name: "피해자" }, "cyanide", false, NOW, game.player(0));
  doctor.x = corpse.x;
  doctor.y = corpse.y;
  useOnCorpse(game.ctx, doctor, give(doctor, "evidence_bag"), corpse.id, NOW);
  const res = useOnCorpse(game.ctx, doctor, give(doctor, "poison_test"), corpse.id, NOW);
  assert.match(res.notice, /청산/);
});

