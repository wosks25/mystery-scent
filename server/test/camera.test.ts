import assert from "node:assert/strict";
import { test } from "node:test";
import { Encoder, StateView } from "@colyseus/schema";
import { CAMERA_LIMIT, busyWatching, forgetCameras, placeCamera, stepCameraViews, takeCamera, watchCamera } from "../src/systems/CameraSystem";
import { eyeOf, updateViews } from "../src/systems/VisionSystem";
import { NOW, addNpc, give, makeGame } from "./helpers";

/** p1 이 1층 로비에 카메라를 깐 판 */
function planted() {
  const game = makeGame(4);
  // StateView 는 인코더에 연결된 상태라야 객체를 구분한다
  new Encoder(game.state);
  const owner = game.player(1);
  placeCamera(game.ctx, owner, give(owner, "camera"));
  return { ...game, owner, camera: game.ctx.cameras[0]! };
}

test("설치하면 위치는 주인에게만 가고, 모두가 보는 불빛에는 주인 정보가 없다", () => {
  const game = makeGame(4);
  const owner = game.player(1);
  const res = placeCamera(game.ctx, owner, give(owner, "camera"));
  assert.equal(owner.inventory.length, 0);
  assert.deepEqual(res.out.map((m) => [m.to, m.type]), [["p1", "myCameras"]]);
  const light = [...game.state.cameraLights.values()][0]!;
  assert.deepEqual(Object.keys(light.toJSON()).sort(), ["floor", "id", "x", "y"]);
  assert.ok(!JSON.stringify(res.out).includes("ownerId"));
});

test("붉은 점은 시야 안에 있는 사람 누구에게나 보이고, 다른 층 사람에게는 안 간다", () => {
  const { ctx, player, state, camera } = planted();
  player(3).floor = "FLOOR_3";
  const views = new Map([["p2", new StateView()], ["p3", new StateView()]]);
  updateViews(ctx, views, NOW);
  const light = state.cameraLights.get(camera.id)!;
  assert.equal(views.get("p2")!.has(light), true);
  assert.equal(views.get("p3")!.has(light), false);
});

test("카메라를 보면 카메라 주변이 보이고 내 주변은 안 보인다. 끄면 돌아온다", () => {
  const { ctx, state, owner, camera } = planted();
  const near = addNpc(state, "카메라앞", camera.x + 60, camera.y);
  owner.floor = "FLOOR_3";
  const beside = addNpc(state, "내옆", owner.x + 30, owner.y, "FLOOR_3");
  const view = new StateView();
  const look = () => {
    updateViews(ctx, new Map([["p1", view]]), NOW);
    return [view.has(near), view.has(beside)];
  };
  assert.deepEqual(look(), [false, true]);
  watchCamera(ctx, owner, camera.id, false, NOW);
  assert.deepEqual(look(), [true, false]);
  watchCamera(ctx, owner, null, false, NOW);
  assert.deepEqual(look(), [false, true]);
});

test("정전 중에는 손전등을 켜도 카메라 시야가 좁다", () => {
  const { ctx, state, owner, camera } = planted();
  state.blackout = true;
  ctx.flashlightUntil.set("p1", NOW + 9999);
  watchCamera(ctx, owner, camera.id, false, NOW);
  assert.equal(eyeOf(ctx, owner, NOW).radius, 56);
});

test("은신한 살인마는 카메라에도 안 보인다", () => {
  const { ctx, player, owner, camera } = planted();
  const view = new StateView();
  watchCamera(ctx, owner, camera.id, false, NOW);
  updateViews(ctx, new Map([["p1", view]]), NOW);
  assert.equal(view.has(player(0)), true);
  ctx.stealthUntil.set("p0", NOW + 1000);
  updateViews(ctx, new Map([["p1", view]]), NOW);
  assert.equal(view.has(player(0)), false);
});

test("남의 카메라는 보거나 회수할 수 없다", () => {
  const { ctx, player, camera } = planted();
  watchCamera(ctx, player(2), camera.id, false, NOW);
  assert.equal(ctx.cameraViews.size, 0);
  takeCamera(ctx, player(2), camera.id);
  assert.equal(ctx.cameras.length, 1);
  assert.equal(player(2).inventory.length, 0);
});

test("가까이 가서 회수하면 가방으로 돌아오고 불빛이 사라진다. 멀거나 가방이 차면 안 된다", () => {
  const { ctx, state, owner, camera } = planted();
  owner.x += 100;
  takeCamera(ctx, owner, camera.id);
  assert.equal(ctx.cameras.length, 1);
  owner.x -= 100;
  // 회사원은 7칸
  for (let i = 0; i < 7; i += 1) give(owner, "flashlight");
  assert.match(takeCamera(ctx, owner, camera.id).notice, /가득/);
  owner.inventory.pop();
  takeCamera(ctx, owner, camera.id);
  assert.equal(owner.inventory.at(-1)!.itemId, "camera");
  assert.equal(ctx.cameras.length + state.cameraLights.size, 0);
});

test("보는 동안에는 손을 쓰는 행동이 막히고, 죽거나 투표가 시작되면 끝난다", () => {
  for (const end of ["dead", "vote"]) {
    const { ctx, state, owner, camera } = planted();
    watchCamera(ctx, owner, camera.id, false, NOW);
    assert.equal(busyWatching(ctx, "p1", "useItem"), true);
    assert.equal(busyWatching(ctx, "p1", "chat"), false);
    assert.equal(busyWatching(ctx, "p2", "useItem"), false);
    assert.deepEqual(stepCameraViews(ctx), []);
    if (end === "dead") owner.isAlive = false;
    else state.phase = "DEDUCTION";
    assert.deepEqual(stepCameraViews(ctx), [{ to: "p1", type: "cameraView", payload: { camera: null } }]);
    assert.equal(busyWatching(ctx, "p1", "useItem"), false);
  }
});

test("최대 3개까지 깔 수 있고, 주인이 나가면 모두 사라진다", () => {
  const { ctx, state, owner } = planted();
  for (let i = 1; i < CAMERA_LIMIT; i += 1) placeCamera(ctx, owner, give(owner, "camera"));
  const extra = give(owner, "camera");
  assert.match(placeCamera(ctx, owner, extra).notice, /최대/);
  assert.equal(owner.inventory.length, 1);
  forgetCameras(ctx, "p1");
  assert.equal(ctx.cameras.length + state.cameraLights.size, 0);
});
