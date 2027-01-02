import { zoneLabel, type FloorId } from "@mystery/shared";
import type { PlayerState } from "../schema/GameState";
import type { Outbound, RoomContext } from "./RoomContext";

/** 이 거리 안에 붙어 있으면 "뭉쳐 있다"로 본다 (같은 층) */
export const CLUSTER_RADIUS = 160;
/** 이만큼 계속 뭉쳐 있으면 살인마에게 경고 */
export const CLUSTER_WARN_MS = 10_000;
/** 같은 무리에 대한 경고는 이 간격보다 자주 보내지 않는다 */
export const CLUSTER_REPEAT_MS = 30_000;

export interface ClusterState {
  /** 플레이어별로 누군가와 붙어 있기 시작한 시각 */
  since: Map<string, number>;
  /** 무리(구성원 id 묶음)별 마지막 경고 시각 */
  warnedAt: Map<string, number>;
}

export function newClusterState(): ClusterState {
  return { since: new Map(), warnedAt: new Map() };
}

/**
 * 생존자(살인마 제외) 2명 이상이 10초 넘게 뭉쳐 있으면 살아 있는 살인마에게만 경고를 보낸다.
 * 어느 구역인지(방 이름)도 알려 준다.
 */
export function stepClusters(ctx: RoomContext, cs: ClusterState, now: number): Outbound[] {
  if (ctx.state.phase !== "PLAYING") {
    cs.since.clear();
    return [];
  }
  const killerId = [...ctx.killers.entries()].find(([, k]) => k)?.[0];
  const killer = killerId ? ctx.state.players.get(killerId) : undefined;
  const people = [...ctx.state.players.values()].filter((p) => p.isAlive && p.sessionId !== killerId);
  const near = (a: PlayerState, b: PlayerState) => a.floor === b.floor && Math.hypot(a.x - b.x, a.y - b.y) <= CLUSTER_RADIUS;

  for (const p of people) {
    if (people.some((o) => o !== p && near(p, o))) {
      if (!cs.since.has(p.sessionId)) cs.since.set(p.sessionId, now);
    } else cs.since.delete(p.sessionId);
  }
  for (const id of [...cs.since.keys()]) if (!people.some((p) => p.sessionId === id)) cs.since.delete(id);
  if (!killer || !killer.isAlive) return [];

  // 10초 넘게 붙어 있던 사람끼리 무리를 묶는다
  const long = people.filter((p) => now - (cs.since.get(p.sessionId) ?? now) >= CLUSTER_WARN_MS);
  const seen = new Set<string>();
  const out: Outbound[] = [];
  for (const start of long) {
    if (seen.has(start.sessionId)) continue;
    const group: PlayerState[] = [];
    const queue = [start];
    seen.add(start.sessionId);
    while (queue.length) {
      const cur = queue.pop()!;
      group.push(cur);
      for (const o of long) if (!seen.has(o.sessionId) && near(cur, o)) { seen.add(o.sessionId); queue.push(o); }
    }
    if (group.length < 2) continue;
    const key = group.map((p) => p.sessionId).sort().join(",");
    if (now - (cs.warnedAt.get(key) ?? -Infinity) < CLUSTER_REPEAT_MS) continue;
    cs.warnedAt.set(key, now);
    const where = zoneLabel(group[0]!.floor as FloorId, group[0]!.x, group[0]!.y);
    out.push({ to: killer.sessionId, type: "notice", payload: { text: `⚠ 생존자 ${group.length}명이 10초 넘게 뭉쳐 있습니다: ${where}` } });
  }
  return out;
}
