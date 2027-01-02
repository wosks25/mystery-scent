import { ITEMS, walledRoomAt, type FloorId, type ItemId } from "@mystery/shared";
import { GameState, NpcState, PlayerState } from "../src/schema/GameState";
import { createBombLedger } from "../src/systems/BombSystem";
import { makeSlot } from "../src/systems/ItemSystem";
import { killWinDeathsFor } from "../src/systems/PhaseSystem";
import type { RoomContext } from "../src/systems/RoomContext";

export const NOW = 1_800_000_000_000;

/** 플레이어 n명이 1층 로비에 모여 게임 중인 판. p0 이 살인마다. */
export function makeGame(n: number) {
  const state = new GameState();
  state.phase = "PLAYING";
  state.playerKillMode = "ALLOWED";
  state.killWinDeaths = killWinDeathsFor(n);
  const ctx: RoomContext = {
    state,
    startPlayers: n,
    killers: new Map(),
    hadBloodEver: new Set(),
    bloodGrace: new Map(),
    poisons: new Map(),
    bombs: createBombLedger(),
    laundryLog: [],
    coop: new Map(),
    votes: new Map(),
    fuseReadyAt: { value: 0 },
    announcements: [],
    killCooldown: new Map(),
    flashlightUntil: new Map(),
    stealthOffers: new Map(),
    stealthUntil: new Map(),
    stealReadyAt: new Map(),
    wetLeft: new Map(),
    surveillanceReadyAt: new Map(),
    frozenUntil: new Map(),
    sprintUntil: new Map(),
    bracelets: [],
    cameras: [],
    cameraViews: new Map(),
  };
  for (let i = 0; i < n; i += 1) {
    const p = new PlayerState();
    p.sessionId = `p${i}`;
    p.nickname = `사람${i}`;
    p.floor = "FLOOR_1";
    p.x = 1200 + i * 20;
    p.y = 750;
    p.isAlive = true;
    p.job = "OFFICE_WORKER";
    p.gender = "MALE";
    p.profileReady = true;
    state.players.set(p.sessionId, p);
    ctx.killers.set(p.sessionId, i === 0);
  }
  const player = (i: number) => state.players.get(`p${i}`)!;
  return { state, ctx, player };
}

export function addNpc(state: GameState, id: string, x: number, y: number, floor: FloorId = "FLOOR_1") {
  const npc = new NpcState();
  npc.id = id;
  npc.name = id;
  npc.floor = floor;
  npc.x = x;
  npc.y = y;
  npc.isAlive = true;
  state.npcs.set(id, npc);
  return npc;
}

export function give(p: PlayerState, id: ItemId) {
  if (!ITEMS[id]) throw new Error(`없는 아이템: ${id}`);
  const slot = makeSlot(id);
  p.inventory.push(slot);
  return p.inventory[p.inventory.length - 1]!;
}

/** 그 층에서 벽으로 둘러싸인 방 안의 한 점 */
export function insideRoom(floor: FloorId): { x: number; y: number } {
  for (let x = 60; x < 2340; x += 40) for (let y = 60; y < 1440; y += 40) if (walledRoomAt(floor, x, y)) return { x, y };
  throw new Error("방이 없습니다");
}
