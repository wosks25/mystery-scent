import { BLAST_RADIUS, walledRoomAt, type FloorId, type ItemId, type MyBombMessage, type PlayerKillMode } from "@mystery/shared";
import { BombState, type GameState, type PlayerState } from "../schema/GameState";
import { killEntity, nextEntityId } from "./CorpseSystem";
import { evaluatePlayerKill } from "./KillRuleSystem";
import type { SoundAlert } from "./WeaponSystem";

interface Spot {
  floor: FloorId;
  x: number;
  y: number;
}

/**
 * 폭탄 설치자 정보는 서버에만 둔다. (클라이언트 동기화 금지: 설치자 = 살인마 노출)
 * - 시한폭탄: 표식만 공유 상태(state.bombs)에 올리고, 주인은 timeOwners 에 보관
 * - 원격폭탄: 공유 상태에 아예 올리지 않고 remote(주인 sessionId → 위치)에만 보관
 */
export interface BombLedger {
  timeOwners: Map<string, string>;
  remote: Map<string, Spot>;
  /** 드라이아이스: 표식 없이 서버에만 존재 */
  dryIce: Array<Spot & { ownerId: string; at: number }>;
}

export function createBombLedger(): BombLedger {
  return { timeOwners: new Map(), remote: new Map(), dryIce: [] };
}

export function plantDryIce(ledger: BombLedger, actor: PlayerState, at: number): void {
  ledger.dryIce.push({ floor: actor.floor as FloorId, x: actor.x, y: actor.y, ownerId: actor.sessionId, at });
}

export function plantTimeBomb(state: GameState, ledger: BombLedger, actor: PlayerState, detonateAt: number): BombState {
  const bomb = new BombState();
  bomb.id = nextEntityId("bomb");
  bomb.kind = "time_bomb";
  bomb.floor = actor.floor;
  bomb.x = actor.x;
  bomb.y = actor.y;
  bomb.detonateAt = detonateAt;
  state.bombs.set(bomb.id, bomb);
  ledger.timeOwners.set(bomb.id, actor.sessionId);
  return bomb;
}

export function hasRemoteBomb(ledger: BombLedger, ownerId: string): boolean {
  return ledger.remote.has(ownerId);
}

export function plantRemoteBomb(ledger: BombLedger, actor: PlayerState): void {
  ledger.remote.set(actor.sessionId, { floor: actor.floor as FloorId, x: actor.x, y: actor.y });
}

export function detonateRemoteBomb(state: GameState, ledger: BombLedger, ownerId: string): { hits: number; floor: FloorId } | null {
  const spot = ledger.remote.get(ownerId);
  if (!spot) return null;
  ledger.remote.delete(ownerId);
  return { hits: blast(state, spot, "remote_bomb", ownerId, true), floor: spot.floor };
}

export function stepTimeBombs(state: GameState, ledger: BombLedger, now: number): SoundAlert[] {
  const alerts: SoundAlert[] = [];
  for (const bomb of [...state.bombs.values()]) {
    if (bomb.kind !== "time_bomb" || bomb.detonateAt <= 0 || now < bomb.detonateAt) continue;
    const ownerId = ledger.timeOwners.get(bomb.id) ?? "";
    state.bombs.delete(bomb.id);
    ledger.timeOwners.delete(bomb.id);
    const floor = bomb.floor as FloorId;
    blast(state, { floor, x: bomb.x, y: bomb.y }, "time_bomb", ownerId, true);
    alerts.push({ kind: "EXPLOSION", floor });
  }
  // 드라이아이스는 무음·무혈
  for (const ice of [...ledger.dryIce]) {
    if (now < ice.at) continue;
    ledger.dryIce.splice(ledger.dryIce.indexOf(ice), 1);
    blast(state, ice, "dry_ice", ice.ownerId, false);
  }
  return alerts;
}

export function myBombView(ledger: BombLedger, ownerId: string): MyBombMessage {
  const spot = ledger.remote.get(ownerId);
  return { bomb: spot ? { ...spot } : null };
}

export function forgetBombOwner(ledger: BombLedger, ownerId: string): void {
  ledger.remote.delete(ownerId);
}

/**
 * 방 단위 광역 살해: 벽으로 둘러싸인 방 안이면 그 방 전체, 복도·야외면 반경 BLAST_RADIUS.
 * 설치자 본인은 제외. 추리(DEDUCTION) 중에는 플레이어가 죽지 않는다.
 */
function blast(state: GameState, spot: Spot, kind: ItemId, ownerId: string, bleeding: boolean): number {
  const now = Date.now();
  const owner = state.players.get(ownerId);
  const room = walledRoomAt(spot.floor, spot.x, spot.y);
  const hit = (floor: string, x: number, y: number) =>
    floor === spot.floor && (room
      ? x >= room.x && x <= room.x + room.w && y >= room.y && y <= room.y + room.h
      : Math.hypot(x - spot.x, y - spot.y) <= BLAST_RADIUS);
  let hits = 0;
  for (const npc of state.npcs.values()) {
    if (!npc.isAlive || !hit(npc.floor, npc.x, npc.y)) continue;
    killEntity(state, { kind: "npc", npc, name: npc.name }, kind, bleeding, now, owner);
    hits += 1;
  }
  const playersAllowed = evaluatePlayerKill(state.playerKillMode as PlayerKillMode).ok && state.phase === "PLAYING";
  for (const player of state.players.values()) {
    if (!playersAllowed || !player.isAlive || player.sessionId === ownerId || !hit(player.floor, player.x, player.y)) continue;
    killEntity(state, { kind: "player", player, name: player.characterName || player.nickname }, kind, bleeding, now, owner);
    hits += 1;
  }
  return hits;
}
