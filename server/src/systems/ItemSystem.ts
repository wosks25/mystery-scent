import {
  FARM_BASE_MS,
  FARM_SPOTS,
  rollWeaponClass,
  INTERACT_RADIUS,
  ITEMS,
  OFFICE_WORKER_FARM_FACTOR,
  START_ITEM_COUNT,
  JOB_START_ITEM,
  START_ITEM_POOL,
  TRASH_BINS,
  bagLimit,
  hasLineOfSight,
  type FloorId,
  type ItemId,
  type Wall,
} from "@mystery/shared";
import { pickWeapon, rollFarmItems } from "./LootTable";
import { FarmSpotState, ItemSlotState, TrashBinState, type GameState, type PlayerState } from "../schema/GameState";

export interface FarmJob {
  spotId: string;
  until: number;
}

let slotSeq = 1;

export function makeSlot(itemId: ItemId): ItemSlotState {
  const def = ITEMS[itemId];
  const slot = new ItemSlotState();
  slot.uid = `it-${slotSeq++}`;
  slot.itemId = itemId;
  // 권총은 3~5발 중 무작위
  slot.usesLeft = itemId === "pistol" ? 3 + Math.floor(Math.random() * 3) : def.uses ?? -1;
  slot.equipped = false;
  return slot;
}

/** floors: 이번 판 맵의 층. 다른 맵의 파밍 지점·쓰레기통은 만들지 않는다. */
export function initWorldItems(state: GameState, spotQueues: Map<string, ItemId[]>, floors?: readonly FloorId[]): void {
  state.farmSpots.clear();
  state.trashBins.clear();
  spotQueues.clear();

  for (const def of FARM_SPOTS) {
    if (floors && !floors.includes(def.floor)) continue;
    const spot = new FarmSpotState();
    spot.id = def.id;
    spot.floor = def.floor;
    spot.x = def.x;
    spot.y = def.y;
    spot.label = def.label;
    spot.killerOnly = def.killerOnly === true;
    // 살인마 전용 상자는 정해진 물건 그대로, 일반 파밍은 확률표대로 뽑는다
    const items = def.killerOnly ? shuffle([...def.pool]) : rollFarmItems(def.pool, def.pool.length);
    spot.stock = items.length;
    state.farmSpots.set(def.id, spot);
    spotQueues.set(def.id, items);
  }

  // 루미놀은 맵 전체에 1개만: 파밍 지점 중 한 곳의 추리도구 하나를 루미놀로 바꾼다.
  const candidates = [...spotQueues.entries()].filter(([id, queue]) =>
    !state.farmSpots.get(id)?.killerOnly && queue.some((item) => ITEMS[item].category === "DEDUCTION_TOOL"));
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  if (pick) {
    const queue = pick[1];
    const at = queue.findIndex((item) => ITEMS[item].category === "DEDUCTION_TOOL");
    queue[at] = "luminol";
  }

  for (const def of TRASH_BINS) {
    if (floors && !floors.includes(def.floor)) continue;
    const bin = new TrashBinState();
    bin.id = def.id;
    bin.floor = def.floor;
    bin.x = def.x;
    bin.y = def.y;
    bin.label = def.label;
    state.trashBins.set(def.id, bin);
  }
}

export function beginFarm(args: {
  player: PlayerState;
  spot: FarmSpotState | undefined;
  queue: ItemId[] | undefined;
  active: Map<string, FarmJob>;
  now: number;
  blockers?: Wall[];
  /** 이 플레이어가 살인마인지 (살인마 전용 지점 판정) */
  isKiller?: boolean;
}): string | null {
  const { player, spot, queue, active, now, blockers = [] } = args;
  if (!player.isAlive) return "사망 상태에서는 파밍할 수 없습니다.";
  if (active.has(player.sessionId)) return "이미 파밍 중입니다.";
  if (!spot || spot.floor !== player.floor) return "파밍 지점이 없습니다.";
  if (spot.killerOnly && !args.isKiller) return "잠겨 있어 열 수 없습니다.";
  if (Math.hypot(spot.x - player.x, spot.y - player.y) > INTERACT_RADIUS) return "더 가까이 가야 합니다.";
  if (!hasLineOfSight(player.floor as FloorId, player.x, player.y, spot.x, spot.y, blockers)) return "벽에 가로막혀 있습니다.";
  if (!queue || queue.length === 0) return "이곳에는 남은 아이템이 없습니다.";
  if (player.inventory.length >= bagLimit(player.job, player.profileReady)) return "가방이 가득 찼습니다.";

  const ms = player.profileReady && player.job === "OFFICE_WORKER"
    ? Math.round(FARM_BASE_MS * OFFICE_WORKER_FARM_FACTOR)
    : FARM_BASE_MS;
  const until = now + ms;
  active.set(player.sessionId, { spotId: spot.id, until });
  player.farmingUntil = until;
  return null;
}

export function stepFarming(args: {
  now: number;
  players: Map<string, PlayerState>;
  farmSpots: Map<string, FarmSpotState>;
  spotQueues: Map<string, ItemId[]>;
  active: Map<string, FarmJob>;
}): Array<{ sessionId: string; text: string; cue?: "PICKUP" }> {
  const notices: Array<{ sessionId: string; text: string; cue?: "PICKUP" }> = [];
  for (const [sessionId, job] of [...args.active.entries()]) {
    const player = args.players.get(sessionId);
    const spot = args.farmSpots.get(job.spotId);
    if (!player || !player.isAlive || !spot || spot.floor !== player.floor) {
      if (player) player.farmingUntil = 0;
      args.active.delete(sessionId);
      continue;
    }
    if (Math.hypot(spot.x - player.x, spot.y - player.y) > INTERACT_RADIUS + 16) {
      player.farmingUntil = 0;
      args.active.delete(sessionId);
      notices.push({ sessionId, text: "파밍이 취소되었습니다." });
      continue;
    }
    if (args.now < job.until) continue;
    player.farmingUntil = 0;
    args.active.delete(sessionId);
    const queue = args.spotQueues.get(spot.id);
    const limit = bagLimit(player.job, player.profileReady);
    if (!queue || queue.length === 0) {
      notices.push({ sessionId, text: "이미 비어 있는 지점입니다." });
      continue;
    }
    if (player.inventory.length >= limit) {
      notices.push({ sessionId, text: "가방이 가득 차 줍지 못했습니다." });
      continue;
    }
    const itemId = queue.shift()!;
    spot.stock = queue.length;
    player.inventory.push(makeSlot(itemId));
    notices.push({ sessionId, text: `${ITEMS[itemId].name}을(를) 획득했습니다.`, cue: "PICKUP" });
  }
  return notices;
}

export function dropToTrash(player: PlayerState, bin: TrashBinState | undefined, slotUid: string, blockers: Wall[] = []): string {
  if (!player.isAlive) return "사망 상태에서는 버릴 수 없습니다.";
  if (!bin || bin.floor !== player.floor) return "쓰레기통이 없습니다.";
  if (Math.hypot(bin.x - player.x, bin.y - player.y) > INTERACT_RADIUS) return "쓰레기통에 더 가까이 가야 합니다.";
  if (!hasLineOfSight(player.floor as FloorId, player.x, player.y, bin.x, bin.y, blockers)) return "벽에 가로막혀 있습니다.";
  const index = player.inventory.findIndex((item) => item.uid === slotUid);
  if (index < 0) return "해당 아이템이 가방에 없습니다.";
  const [slot] = player.inventory.splice(index, 1);
  if (!slot) return "버릴 수 없습니다.";
  slot.equipped = false;
  bin.items.push(slot);
  return `${ITEMS[slot.itemId as ItemId]?.name ?? slot.itemId}을(를) 쓰레기통에 넣었습니다.`;
}

export function takeFromTrash(player: PlayerState, bin: TrashBinState | undefined, slotUid: string, blockers: Wall[] = []): string {
  if (!player.isAlive) return "사망 상태에서는 꺼낼 수 없습니다.";
  if (!bin || bin.floor !== player.floor) return "쓰레기통이 없습니다.";
  if (Math.hypot(bin.x - player.x, bin.y - player.y) > INTERACT_RADIUS) return "쓰레기통에 더 가까이 가야 합니다.";
  if (!hasLineOfSight(player.floor as FloorId, player.x, player.y, bin.x, bin.y, blockers)) return "벽에 가로막혀 있습니다.";
  if (player.inventory.length >= bagLimit(player.job, player.profileReady)) return "가방이 가득 찼습니다.";
  const index = bin.items.findIndex((item) => item.uid === slotUid);
  if (index < 0) return "이미 다른 사람이 꺼냈습니다.";
  const [slot] = bin.items.splice(index, 1);
  if (!slot) return "꺼낼 수 없습니다.";
  slot.equipped = false;
  player.inventory.push(slot);
  return `${ITEMS[slot.itemId as ItemId]?.name ?? slot.itemId}을(를) 꺼냈습니다.`;
}

export function toggleRaincoat(player: PlayerState, slotUid: string): string {
  if (!player.isAlive) return "사망 상태에서는 착용할 수 없습니다.";
  const slot = player.inventory.find((item) => item.uid === slotUid);
  if (!slot) return "아이템을 찾을 수 없습니다.";
  if (slot.itemId === "bloody_raincoat") return "피묻은 비옷은 착용할 수 없습니다.";
  if (slot.itemId !== "raincoat") return "착용할 수 있는 아이템이 아닙니다.";
  if (slot.equipped) {
    slot.equipped = false;
    return "비옷을 벗었습니다.";
  }
  for (const item of player.inventory) item.equipped = false;
  slot.equipped = true;
  return "비옷을 착용했습니다. (가방 슬롯 유지)";
}

/** 게임 시작 시 랜덤 도구 지급. 살해도구는 1인당 최대 1개 (흉기 기본 지급 금지 원칙 보완) */
export function grantStartingItems(player: PlayerState, count = START_ITEM_COUNT, killer = false): void {
  const pool = shuffle([...START_ITEM_POOL]);
  let weapons = 0;
  // 직업 확정 아이템을 먼저 지급 (살해도구면 무기 1개 제한에 포함)
  const fixed = JOB_START_ITEM[player.job];
  if (fixed) {
    player.inventory.push(makeSlot(fixed));
    if (ITEMS[fixed].category === "MURDER_WEAPON") weapons += 1;
  }
  // 살인마: 랜덤 도구 1칸 대신 근접 살해도구 1개 (무기 1개 제한과는 따로 센다)
  if (killer) player.inventory.push(makeSlot(killerMeleeWeapon()));
  for (const id of pool) {
    if (player.inventory.length >= count) break;
    if (ITEMS[id].category === "MURDER_WEAPON") {
      if (weapons >= 1) continue;
      weapons += 1;
      // 무기 칸은 분류 확률(근접 60·독 25·원거리 10·폭발 5)로 다시 뽑는다
      player.inventory.push(makeSlot(pickWeapon(rollWeaponClass(), [], true)));
      continue;
    }
    player.inventory.push(makeSlot(id));
  }
}

/** 살인마 시작 근접 흉기 (식칼·단도·야구방망이·파이프·밧줄·넥타이 중 하나) */
export function killerMeleeWeapon(): ItemId {
  return pickWeapon("melee", [], true);
}

function shuffle<T>(list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
