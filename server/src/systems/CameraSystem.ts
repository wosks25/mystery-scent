import { hasLineOfSight, type FloorId } from "@mystery/shared";
import type { ItemSlotState, PlayerState } from "../schema/GameState";
import { sightBlockers } from "./DoorSystem";
import { consume } from "./InvestigationSystem";
import { clueOut, displayName, result, type ActionResult, type Outbound, type RoomContext } from "./RoomContext";

/** 감시카메라가 찍는 거리(시야가 트여 있어야 함) / 한 사람이 깔 수 있는 최대 개수 */
export const CAMERA_RANGE = 320;
export const CAMERA_LIMIT = 3;

export interface Camera {
  ownerId: string;
  floor: FloorId;
  x: number;
  y: number;
}

/** 감시카메라: 지금 서 있는 자리에 몰래 설치 (설치 위치는 주인만 안다) */
export function useCamera(ctx: RoomContext, player: PlayerState, slot: ItemSlotState): ActionResult {
  const mine = ctx.cameras.filter((camera) => camera.ownerId === player.sessionId).length;
  if (mine >= CAMERA_LIMIT) return result(`감시카메라는 최대 ${CAMERA_LIMIT}개까지만 깔 수 있습니다.`);
  consume(player, slot);
  ctx.cameras.push({ ownerId: player.sessionId, floor: player.floor as FloorId, x: player.x, y: player.y });
  return result(`감시카메라를 설치했습니다. (${mine + 1}/${CAMERA_LIMIT}) 이 자리 시야 안의 살인·독 주입·폭탄 설치가 찍힙니다.`);
}

/**
 * 감시카메라에 범행이 찍혔는지 확인해 주인에게 알린다.
 * 카메라 시야(CAMERA_RANGE, 벽·문에 안 가려짐) 안에서 일어난 범행만 찍힌다. 자기 카메라에는 안 알린다.
 */
export function cameraCapture(ctx: RoomContext, actor: PlayerState, deed: string, now: number): Outbound[] {
  const out: Outbound[] = [];
  for (const camera of ctx.cameras) {
    if (camera.ownerId === actor.sessionId || camera.floor !== actor.floor) continue;
    const owner = ctx.state.players.get(camera.ownerId);
    if (!owner || !owner.isAlive) continue;
    if (Math.hypot(camera.x - actor.x, camera.y - actor.y) > CAMERA_RANGE) continue;
    if (!hasLineOfSight(camera.floor, camera.x, camera.y, actor.x, actor.y, sightBlockers(ctx.state, camera.floor))) continue;
    out.push(clueOut(owner.sessionId, `[감시카메라] ${displayName(actor)}이(가) ${deed}하는 모습이 찍혔다.`, now));
  }
  return out;
}
