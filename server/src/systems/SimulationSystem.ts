import {
  ELEVATOR_ALERT_RADIUS,
  NPCS,
  PATROL_SPEED,
  ZONES,
  inDust,
  type FloorId,
  type Wall,
} from "@mystery/shared";
import { integrate, type Axis } from "./MovementSystem";
import { elevatorLanding, type Ride } from "./TravelSystem";

interface Body {
  floor: string;
  x: number;
  y: number;
  hasMud: boolean;
  hasDust: boolean;
  job: string;
  profileReady: boolean;
  sessionId: string;
}

interface NpcBody {
  id: string;
  floor: string;
  x: number;
  y: number;
  patrol: boolean;
  isAlive: boolean;
}

export interface ArrivedRide {
  sessionId: string;
  floor: FloorId;
  x: number;
  y: number;
}

export function stepSimulation(args: {
  dt: number;
  now: number;
  players: Iterable<Body>;
  inputs: Map<string, Axis>;
  rides: Map<string, Ride>;
  killers: Map<string, boolean>;
  npcs: Iterable<NpcBody>;
  patrolIndex: Map<string, number>;
  /** 층별 닫힌 문 (이동 차단) */
  blockersFor: (floor: FloorId) => Wall[];
}): ArrivedRide[] {
  const arrived: ArrivedRide[] = [];
  for (const player of args.players) {
    const ride = args.rides.get(player.sessionId);
    if (ride) {
      if (args.now < ride.until) continue;
      const spot = elevatorLanding(ride.dest);
      if (spot) {
        player.floor = ride.dest;
        player.x = spot.x;
        player.y = spot.y;
        arrived.push({ sessionId: player.sessionId, floor: ride.dest, x: spot.x, y: spot.y });
      }
      args.rides.delete(player.sessionId);
    } else {
      integrate(
        player,
        args.inputs.get(player.sessionId) ?? { x: 0, y: 0 },
        args.dt,
        args.killers.get(player.sessionId) === true,
        args.blockersFor(player.floor as FloorId),
      );
    }
    if (ZONES[player.floor as FloorId]?.muddy) player.hasMud = true;
    if (inDust(player.floor as FloorId, player.x, player.y)) player.hasDust = true;
  }

  for (const npc of args.npcs) {
    if (!npc.patrol || !npc.isAlive) continue;
    const route = NPCS.find((item) => item.id === npc.id)?.route;
    if (!route || route.length === 0) continue;
    let index = args.patrolIndex.get(npc.id) ?? 0;
    const target = route[index % route.length];
    if (npc.floor !== target.floor) {
      npc.floor = target.floor;
      npc.x = target.x;
      npc.y = target.y;
      args.patrolIndex.set(npc.id, (index + 1) % route.length);
      continue;
    }
    const dx = target.x - npc.x;
    const dy = target.y - npc.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 8) {
      args.patrolIndex.set(npc.id, (index + 1) % route.length);
      continue;
    }
    const step = Math.min(dist, PATROL_SPEED * args.dt);
    npc.x += (dx / dist) * step;
    npc.y += (dy / dist) * step;
  }

  return arrived;
}

export function playersNearElevator(
  players: Iterable<{ sessionId: string; floor: string; x: number; y: number }>,
  floor: FloorId,
  x: number,
  y: number,
  riderId: string,
): string[] {
  const ids: string[] = [];
  for (const player of players) {
    if (player.sessionId === riderId) {
      ids.push(player.sessionId);
      continue;
    }
    if (player.floor !== floor) continue;
    if (Math.hypot(player.x - x, player.y - y) <= ELEVATOR_ALERT_RADIUS) ids.push(player.sessionId);
  }
  return ids;
}
