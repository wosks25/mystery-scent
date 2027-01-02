import { INTERACT_RADIUS, bagLimit, hasLineOfSight, type FloorId, type MyCamera } from "@mystery/shared";
import { CameraLightState, type ItemSlotState, type PlayerState } from "../schema/GameState";
import { sightBlockers } from "./DoorSystem";
import { consume } from "./InvestigationSystem";
import { makeSlot } from "./ItemSystem";
import { result, type ActionResult, type Outbound, type RoomContext } from "./RoomContext";

/**
 * 감시카메라: 설치하면 카메라는 주인에게만 보이고(개인 메시지 myCameras),
 * 다른 사람에게는 2초마다 깜빡이는 붉은 점(state.cameraLights)만 보인다.
 * 주인은 Z 로 카메라 시야를 실시간으로 본다. 보는 동안에는 움직이거나 손을 쓸 수 없다.
 */
/** 한 사람이 깔 수 있는 최대 개수 */
export const CAMERA_LIMIT = 3;

export interface Camera extends MyCamera {
  ownerId: string;
}

/** 카메라를 보는 동안 막는 행동 (몸이 그 자리에 있어야 하는 것들). 이동은 GameRoom.handlePosition 이 막는다. */
const HANDS_BUSY = new Set([
  "travel", "farm", "trashDrop", "trashTake", "useItem", "inspectCorpse", "wash", "fuse", "breaker", "sink",
  "give", "cctv", "talkNpc", "bodyCheck", "steal", "callDeduction", "takeCamera",
]);

let cameraSeq = 1;

const camerasOf = (ctx: RoomContext, id: string) => ctx.cameras.filter((camera) => camera.ownerId === id);
const view = ({ id, floor, x, y }: Camera): MyCamera => ({ id, floor, x, y });

export function myCamerasOut(ctx: RoomContext, id: string): Outbound {
  return { to: id, type: "myCameras", payload: { cameras: camerasOf(ctx, id).map(view) } };
}

function viewOut(to: string, camera: Camera | null): Outbound {
  return { to, type: "cameraView", payload: { camera: camera && view(camera) } };
}

/** 지금 서 있는 자리에 설치 */
export function placeCamera(ctx: RoomContext, player: PlayerState, slot: ItemSlotState): ActionResult {
  const mine = camerasOf(ctx, player.sessionId).length;
  if (mine >= CAMERA_LIMIT) return result(`감시카메라는 최대 ${CAMERA_LIMIT}개까지만 깔 수 있습니다.`);
  consume(player, slot);
  const camera: Camera = { id: `cam-${cameraSeq++}`, ownerId: player.sessionId, floor: player.floor as FloorId, x: player.x, y: player.y };
  ctx.cameras.push(camera);
  const light = new CameraLightState();
  Object.assign(light, view(camera));
  ctx.state.cameraLights.set(camera.id, light);
  return result(`감시카메라를 설치했습니다. (${mine + 1}/${CAMERA_LIMIT}) 카메라는 나에게만 보이지만 깜빡이는 붉은 점은 누구나 볼 수 있습니다.`, [myCamerasOut(ctx, player.sessionId)]);
}

function removeCamera(ctx: RoomContext, camera: Camera): void {
  ctx.cameras.splice(ctx.cameras.indexOf(camera), 1);
  ctx.state.cameraLights.delete(camera.id);
}

/** 내 카메라 회수: 가까이 가서 E. 가방에 한 칸이 있어야 한다. */
export function takeCamera(ctx: RoomContext, player: PlayerState, cameraId: unknown): ActionResult {
  if (!player.isAlive) return result("사망 상태에서는 회수할 수 없습니다.");
  const phase = ctx.state.phase;
  if (phase !== "PLAYING" && phase !== "DEDUCTION") return result("게임 중에만 회수할 수 있습니다.");
  const camera = camerasOf(ctx, player.sessionId).find((c) => c.id === cameraId);
  if (!camera) return result("내가 설치한 카메라가 아닙니다.");
  if (camera.floor !== player.floor || Math.hypot(camera.x - player.x, camera.y - player.y) > INTERACT_RADIUS) return result("카메라에 더 가까이 가야 합니다.");
  if (!hasLineOfSight(camera.floor, player.x, player.y, camera.x, camera.y, sightBlockers(ctx.state, camera.floor))) return result("벽에 가로막혀 있습니다.");
  if (player.inventory.length >= bagLimit(player.job, player.profileReady)) return result("가방이 가득 찼습니다.");
  removeCamera(ctx, camera);
  player.inventory.push(makeSlot("camera"));
  return result("감시카메라를 회수했습니다.", [myCamerasOut(ctx, player.sessionId)]);
}

/** 보기 시작·카메라 바꾸기 (cameraId 가 null 이면 끄기). riding: 엘리베이터를 타는 중 */
export function watchCamera(ctx: RoomContext, player: PlayerState, cameraId: unknown, riding: boolean, now: number): ActionResult {
  const stop = (notice: string) => {
    ctx.cameraViews.delete(player.sessionId);
    return result(notice, [viewOut(player.sessionId, null)]);
  };
  if (cameraId === null) return stop("");
  if (!player.isAlive) return stop("유령은 감시카메라를 볼 수 없습니다.");
  if (ctx.state.phase !== "PLAYING") return stop("게임 진행 중에만 감시카메라를 볼 수 있습니다.");
  if (riding || player.farmingUntil > now) return stop("지금은 감시카메라를 볼 수 없습니다.");
  const camera = camerasOf(ctx, player.sessionId).find((c) => c.id === cameraId);
  if (!camera) return stop("설치한 감시카메라가 없습니다.");
  ctx.cameraViews.set(player.sessionId, camera.id);
  return result("", [viewOut(player.sessionId, camera)]);
}

export function viewedCamera(ctx: RoomContext, sessionId: string): Camera | undefined {
  const id = ctx.cameraViews.get(sessionId);
  return id === undefined ? undefined : ctx.cameras.find((camera) => camera.id === id);
}

export function busyWatching(ctx: RoomContext, sessionId: string, action: string): boolean {
  return ctx.cameraViews.has(sessionId) && HANDS_BUSY.has(action);
}

/** 매 틱: 죽거나 추리 투표·결과로 넘어가면 카메라 보기를 끝낸다 */
export function stepCameraViews(ctx: RoomContext): Outbound[] {
  const out: Outbound[] = [];
  for (const id of ctx.cameraViews.keys()) {
    if (ctx.state.phase === "PLAYING" && ctx.state.players.get(id)?.isAlive && viewedCamera(ctx, id)) continue;
    ctx.cameraViews.delete(id);
    out.push(viewOut(id, null));
  }
  return out;
}

/** 나간 사람의 카메라는 불빛까지 치운다 */
export function forgetCameras(ctx: RoomContext, ownerId: string): void {
  ctx.cameraViews.delete(ownerId);
  for (const camera of camerasOf(ctx, ownerId)) removeCamera(ctx, camera);
}

/** 판을 처음 상태로 */
export function clearCameras(ctx: RoomContext): void {
  ctx.cameras.length = 0;
  ctx.cameraViews.clear();
  ctx.state.cameraLights.clear();
}
