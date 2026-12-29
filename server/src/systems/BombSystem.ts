import { BLAST_RADIUS, walledRoomAt, type FloorId, type ItemId, type MyBombMessage, type PlayerKillMode } from "@mystery/shared";
import { BombRoomState, BombState, ScorchState, type GameState, type PlayerState } from "../schema/GameState";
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

/** 폭탄·드라이아이스는 벽과 문으로 둘러싸인 방 안에만 놓을 수 있다. (복도·로비·옥상 바깥·야외 광장 불가) */
export function bombPlacementError(actor: PlayerState): string | null {
  if (walledRoomAt(actor.floor as FloorId, actor.x, actor.y)) return null;
  return "폭탄은 방 안에만 설치할 수 있습니다. 복도·로비·옥상 바깥·야외에서는 쓸 수 없습니다.";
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

export function detonateRemoteBomb(state: GameState, ledger: BombLedger, ownerId: string): { hits: number; floor: FloorId; x: number; y: number } | null {
  const spot = ledger.remote.get(ownerId);
  if (!spot) return null;
  ledger.remote.delete(ownerId);
  return { hits: blast(state, spot, "remote_bomb", ownerId, true), floor: spot.floor, x: spot.x, y: spot.y };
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
    alerts.push({ kind: "EXPLOSION", floor, x: bomb.x, y: bomb.y });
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
 * 원작처럼 설치자(살인마) 본인도 휘말린다. 군인도 피할 수 없다.
 * 폭탄은 플레이어 살인 금지 방에서도 방 안 사람을 죽인다 (방이 빨갛게 경고되고 삐삐 소리가 나므로 피할 수 있다).
 * 드라이아이스는 경고가 없어 방 규칙을 따른다. 추리(DEDUCTION) 중에는 플레이어가 죽지 않는다.
 */
function blast(state: GameState, spot: Spot, kind: ItemId, ownerId: string, bleeding: boolean): number {
  const now = Date.now();
  const owner = state.players.get(ownerId);
  const room = walledRoomAt(spot.floor, spot.x, spot.y);
  const hit = (floor: string, x: number, y: number) =>
    floor === spot.floor && (room
      ? x >= room.x && x <= room.x + room.w && y >= room.y && y <= room.y + room.h
      : Math.hypot(x - spot.x, y - spot.y) <= BLAST_RADIUS);
  // 폭발(드라이아이스 제외)이면 방이 그을린다: 바닥·벽지·가구가 검게 탄다.
  if (room && kind !== "dry_ice") markScorched(state, spot.floor, room.name, now);
  let hits = 0;
  for (const npc of state.npcs.values()) {
    if (!npc.isAlive || !hit(npc.floor, npc.x, npc.y)) continue;
    killEntity(state, { kind: "npc", npc, name: npc.name }, kind, bleeding, now, owner);
    hits += 1;
  }
  const isBomb = kind !== "dry_ice";
  const playersAllowed = (isBomb || evaluatePlayerKill(state.playerKillMode as PlayerKillMode).ok) && state.phase === "PLAYING";
  for (const player of state.players.values()) {
    if (!playersAllowed || !player.isAlive || !hit(player.floor, player.x, player.y)) continue;
    killEntity(state, { kind: "player", player, name: player.characterName || player.nickname }, kind, bleeding, now, owner);
    hits += 1;
  }
  return hits;
}

function markScorched(state: GameState, floor: FloorId, roomName: string, now: number): void {
  const id = `${floor}:${roomName}`;
  const existing = state.scorches.get(id);
  if (existing) {
    existing.at = now;
    return;
  }
  const scorch = new ScorchState();
  scorch.id = id;
  scorch.floor = floor;
  scorch.room = roomName;
  scorch.at = now;
  state.scorches.set(id, scorch);
}

/** 매 틱: 폭탄(시한·원격)이 놓인 방을 공개 목록에 맞춘다. 설치자 정보는 넣지 않는다. */
export function syncBombRooms(state: GameState, ledger: BombLedger): void {
  type Want = { floor: FloorId; room: NonNullable<ReturnType<typeof walledRoomAt>>; detonateAt: number };
  const want = new Map<string, Want>();
  // detonateAt: 그 방 시한폭탄 중 가장 빠른 시각, 원격폭탄만 있으면 0
  const add = (floor: FloorId, x: number, y: number, detonateAt: number) => {
    const room = walledRoomAt(floor, x, y);
    if (!room) return;
    const id = `${floor}:${room.name}`;
    const prev = want.get(id);
    const times = [prev?.detonateAt ?? 0, detonateAt].filter((t) => t > 0);
    want.set(id, { floor, room, detonateAt: times.length > 0 ? Math.min(...times) : 0 });
  };
  for (const bomb of state.bombs.values()) if (bomb.kind === "time_bomb" && bomb.detonateAt > 0) add(bomb.floor as FloorId, bomb.x, bomb.y, bomb.detonateAt);
  for (const spot of ledger.remote.values()) add(spot.floor, spot.x, spot.y, 0);
  for (const id of [...state.bombRooms.keys()]) if (!want.has(id)) state.bombRooms.delete(id);
  for (const [id, info] of want) {
    let entry = state.bombRooms.get(id);
    if (!entry) {
      entry = new BombRoomState();
      entry.id = id;
      entry.floor = info.floor;
      entry.room = info.room.name;
      entry.x = info.room.x;
      entry.y = info.room.y;
      entry.w = info.room.w;
      entry.h = info.room.h;
      state.bombRooms.set(id, entry);
    }
    if (entry.detonateAt !== info.detonateAt) entry.detonateAt = info.detonateAt;
  }
}

/** 정비공: 폭탄이 설치된 방 안에서 판당 1번, 그 방의 시한·원격폭탄을 모두 해체한다. */
export function defuseBombs(state: GameState, ledger: BombLedger, player: PlayerState, used: Set<string>): string {
  if (!player.isAlive || state.phase !== "PLAYING") return "지금은 해체할 수 없습니다.";
  if (!player.profileReady || player.job !== "MECHANIC") return "폭탄 해체는 정비공만 할 수 있습니다.";
  if (used.has(player.sessionId)) return "폭탄 해체는 한 판에 한 번만 할 수 있습니다.";
  const room = walledRoomAt(player.floor as FloorId, player.x, player.y);
  if (!room) return "폭탄이 있는 방 안에 들어가야 합니다.";
  const inRoom = (floor: string, x: number, y: number) =>
    floor === player.floor && x >= room.x && x <= room.x + room.w && y >= room.y && y <= room.y + room.h;
  let count = 0;
  for (const bomb of [...state.bombs.values()]) {
    if (bomb.kind !== "time_bomb" || !inRoom(bomb.floor, bomb.x, bomb.y)) continue;
    state.bombs.delete(bomb.id);
    ledger.timeOwners.delete(bomb.id);
    count += 1;
  }
  for (const [ownerId, spot] of [...ledger.remote.entries()]) {
    if (!inRoom(spot.floor, spot.x, spot.y)) continue;
    ledger.remote.delete(ownerId);
    count += 1;
  }
  if (count === 0) return "이 방에는 폭탄이 없습니다.";
  used.add(player.sessionId);
  syncBombRooms(state, ledger);
  return `폭탄 ${count}개를 해체했습니다.`;
}
