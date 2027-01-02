import {
  BLACKOUT_FLOORS,
  BLACKOUT_VISION_RADIUS,
  VISION_RADIUS,
  pointInPolygon,
  visibilityPolygon,
  type FloorId,
  type VisionPoint,
} from "@mystery/shared";
import type { StateView } from "@colyseus/schema";
import { OWNER_TAG, type PlayerState } from "../schema/GameState";
import { viewedCamera } from "./CameraSystem";
import { sightBlockers } from "./DoorSystem";
import { isStealthed } from "./KillerSkillSystem";
import type { RoomContext } from "./RoomContext";

/** 서버 판정 시야를 클라이언트 그리기 시야보다 살짝 넓혀, 시야 가장자리에서 데이터가 늦게 도착하지 않게 한다. */
export const VISION_MARGIN = 64;

type Ref = Parameters<StateView["add"]>[0];

function setVisible(view: StateView, obj: Ref, visible: boolean): void {
  const has = view.has(obj);
  if (visible && !has) view.add(obj);
  else if (!visible && has) view.remove(obj);
}

/** 본인 정보(위치 + 본인 전용 필드)를 항상 보이게 등록한다. */
export function registerSelf(view: StateView, me: PlayerState): void {
  view.add(me);
  view.add(me, OWNER_TAG);
}

export function visionRadius(ctx: RoomContext, me: PlayerState, now: number): number {
  const dark = ctx.state.blackout
    && BLACKOUT_FLOORS.includes(me.floor as FloorId)
    && ctx.killers.get(me.sessionId) !== true
    && (ctx.flashlightUntil.get(me.sessionId) ?? 0) <= now;
  return dark ? BLACKOUT_VISION_RADIUS : VISION_RADIUS;
}

/** 지금 보고 있는 눈의 자리. 감시카메라를 보는 중이면 카메라 자리 (정전이면 손전등·살인마와 상관없이 어둡다) */
export function eyeOf(ctx: RoomContext, me: PlayerState, now: number): { floor: FloorId; x: number; y: number; radius: number } {
  const camera = viewedCamera(ctx, me.sessionId);
  if (!camera) return { floor: me.floor as FloorId, x: me.x, y: me.y, radius: visionRadius(ctx, me, now) };
  const dark = ctx.state.blackout && BLACKOUT_FLOORS.includes(camera.floor);
  return { floor: camera.floor, x: camera.x, y: camera.y, radius: dark ? BLACKOUT_VISION_RADIUS : VISION_RADIUS };
}

/**
 * 매 틱: 각 클라이언트가 볼 수 있는 엔티티만 StateView 에 남긴다.
 * 시야 밖 플레이어·NPC·폭탄의 위치, 쓰레기통 내용물은 아예 전송되지 않는다.
 * 유령과 결과 화면에서는 전부 보인다.
 */
export function updateViews(ctx: RoomContext, views: Map<string, StateView>, now: number): void {
  const state = ctx.state;
  for (const [sessionId, view] of views) {
    const me = state.players.get(sessionId);
    if (!me) continue;
    if (!view.hasTag(me, OWNER_TAG)) registerSelf(view, me);
    const omniscient = !me.isAlive || state.phase === "RESULT";
    const eye = eyeOf(ctx, me, now);
    let poly: VisionPoint[] | null = null;
    if (!omniscient) {
      poly = visibilityPolygon(eye.floor, eye.x, eye.y, eye.radius + VISION_MARGIN, sightBlockers(state, eye.floor));
    }
    const sees = (floor: string, x: number, y: number) => omniscient || (floor === eye.floor && pointInPolygon(poly!, x, y));

    for (const other of state.players.values()) {
      if (other === me) continue;
      // 살아 있는 사람에게 유령과 은신 중인 살인마는 보이지 않는다.
      const hidden = !other.isAlive || isStealthed(ctx, other.sessionId, now);
      setVisible(view, other, omniscient || (!hidden && sees(other.floor, other.x, other.y)));
    }
    for (const npc of state.npcs.values()) setVisible(view, npc, npc.isAlive && sees(npc.floor, npc.x, npc.y));
    // 시체는 한 번 발견하면 계속 기억한다.
    for (const corpse of state.corpses.values()) {
      if (!view.has(corpse) && sees(corpse.floor, corpse.x, corpse.y)) view.add(corpse);
    }
    for (const bomb of state.bombs.values()) setVisible(view, bomb, sees(bomb.floor, bomb.x, bomb.y));
    for (const light of state.cameraLights.values()) setVisible(view, light, sees(light.floor, light.x, light.y));
    for (const bin of state.trashBins.values()) setVisible(view, bin, sees(bin.floor, bin.x, bin.y));
  }
}
