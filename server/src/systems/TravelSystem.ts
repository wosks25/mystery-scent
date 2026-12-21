import { warpPlayer } from "./PositionSystem";
import {
  ELEVATOR_WAIT_MS,
  FLOOR_LABEL,
  INDOOR_FLOORS,
  INTERACT_RADIUS,
  ZONES,
  adjacentFloors,
  findPortal,
  type FloorId,
  type Portal,
} from "@mystery/shared";

export interface Ride {
  dest: FloorId;
  until: number;
}

export interface Traveler {
  floor: string;
  x: number;
  y: number;
  warp: number;
}

export type TravelResult =
  | { ok: true; mode: "instant"; floor: FloorId; x: number; y: number }
  | { ok: true; mode: "elevator"; dest: FloorId; until: number }
  | { ok: false; reason: string };

export function applyClientTravel(args: {
  player: Traveler;
  portalId: unknown;
  destFloor: unknown;
  riding: boolean;
  now: number;
  beginRide: (ride: Ride) => void;
}): string | null {
  if (args.riding) return "엘리베이터를 타는 중입니다.";
  const result = requestTravel(args.player, args.portalId, args.destFloor, args.now);
  if (!result.ok) return result.reason;
  if (result.mode === "instant") {
    warpPlayer(args.player, result.floor, result.x, result.y);
    return null;
  }
  args.beginRide({ dest: result.dest, until: result.until });
  return "엘리베이터를 기다립니다. 3초 후 도착합니다.";
}

export function requestTravel(player: Traveler, portalId: unknown, destFloor: unknown, now: number): TravelResult {
  const portal = typeof portalId === "string" ? findPortal(portalId) : undefined;
  if (!portal || portal.floor !== player.floor) return { ok: false, reason: "이동 시설이 없습니다." };
  if (Math.hypot(portal.x - player.x, portal.y - player.y) > INTERACT_RADIUS) {
    return { ok: false, reason: "더 가까이 가야 합니다." };
  }
  if (!isFloor(destFloor)) return { ok: false, reason: "층이 올바르지 않습니다." };
  if (destFloor === player.floor) return { ok: false, reason: "이미 그 층에 있습니다." };

  if (portal.kind === "gate") {
    if (portal.toFloor !== destFloor || portal.toX === undefined || portal.toY === undefined) {
      return { ok: false, reason: "이 문은 그쪽으로 이어지지 않습니다." };
    }
    return { ok: true, mode: "instant", floor: destFloor, x: portal.toX, y: portal.toY };
  }

  if (portal.kind === "left" || portal.kind === "right") {
    if (!adjacentFloors(portal.floor).includes(destFloor)) {
      return { ok: false, reason: "비상계단은 바로 위·아래 층만 이어집니다." };
    }
    const landing = stairLanding(destFloor, portal.kind);
    return { ok: true, mode: "instant", floor: destFloor, x: landing.x, y: landing.y };
  }

  if (!INDOOR_FLOORS.includes(destFloor)) return { ok: false, reason: "엘리베이터는 1층부터 옥상까지입니다." };
  const landing = stairLanding(destFloor, "elevator");
  if (!landing) return { ok: false, reason: "도착 엘리베이터가 없습니다." };
  return { ok: true, mode: "elevator", dest: destFloor, until: now + ELEVATOR_WAIT_MS };
}

export function elevatorLanding(floor: FloorId): { x: number; y: number } | undefined {
  return stairLanding(floor, "elevator");
}

export function floorButtonLabel(floor: FloorId): string {
  return FLOOR_LABEL[floor];
}

function stairLanding(floor: FloorId, kind: Portal["kind"]): { x: number; y: number } {
  const portal = ZONES[floor].portals.find((item) => item.kind === kind);
  return portal ? { x: portal.x, y: portal.y } : { x: 1200, y: 750 };
}

function isFloor(value: unknown): value is FloorId {
  return value === "OUTDOOR" || value === "FLOOR_1" || value === "FLOOR_2" || value === "FLOOR_3" || value === "FLOOR_4" || value === "ROOFTOP";
}
