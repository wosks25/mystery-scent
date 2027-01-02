import {
  FLOOR_IDS,
  JOB_IDS,
  PHASES,
  isMapId,
  isPlayerKillMode,
  type BombView,
  type CameraLightView,
  type CorpseView,
  type DoorView,
  type FarmSpotView,
  type FloorId,
  type Gender,
  type InventorySlotView,
  type JobId,
  type NpcView,
  type Phase,
  type PlayerView,
  type RoomView,
  type ScorchView,
  type ColdView,
  type BombRoomView,
  type CorpsePinView,
  type TrashBinView,
} from "@mystery/shared";

interface RawSlot {
  uid: string;
  itemId: string;
  usesLeft: number;
  equipped: boolean;
}

interface RawPlayer {
  sessionId: string;
  nickname: string;
  x: number;
  y: number;
  floor: string;
  color: string;
  hasMud: boolean;
  hasDust: boolean;
  hasBlood: boolean;
  bloody?: boolean;
  stunned?: boolean;
  sprinting?: boolean;
  isWet?: boolean;
  stamina?: number;
  exhausted?: boolean;
  warp?: number;
  farmingUntil: number;
  isAlive: boolean;
  isHost: boolean;
  connected?: boolean;
  characterName: string;
  age: number;
  ageBand?: number;
  gender: string;
  job: string;
  profileReady: boolean;
  inventory?: Iterable<RawSlot>;
}

interface RawNpc {
  id: string;
  name: string;
  gender?: string;
  floor: string;
  x: number;
  y: number;
  patrol: boolean;
  isAlive: boolean;
}

interface RawFarmSpot {
  id: string;
  floor: string;
  x: number;
  y: number;
  label: string;
  stock: number;
  killerOnly?: boolean;
}

interface RawTrashBin {
  id: string;
  floor: string;
  x: number;
  y: number;
  label: string;
  items?: Iterable<RawSlot>;
}

interface RawCorpse {
  id: string;
  victimId: string;
  name: string;
  isNpc: boolean;
  gender?: string;
  floor: string;
  x: number;
  y: number;
  hasBloodPuddle: boolean;
  droppedWeapon?: string;
}

interface RawBomb {
  id: string;
  kind: string;
  floor: string;
  x: number;
  y: number;
  detonateAt: number;
}

interface RawState {
  phase?: string;
  mapId?: string;
  iceMeltsAt?: number;
  playerKillMode?: string;
  roomCode?: string;
  playerKillUsed?: boolean;
  phaseEndsAt?: number;
  blackout?: boolean;
  deductionUsed?: boolean;
  deductionMinNpc?: number;
  soundDirection?: boolean;
  killWinDeaths?: number;
  deathCount?: number;
  deductionReadyAt?: number;
  votesCast?: number;
  winner?: string;
  resultText?: string;
  killerName?: string;
  players?: { forEach: (fn: (player: RawPlayer, sessionId: string) => void) => void };
  npcs?: { forEach: (fn: (npc: RawNpc, id: string) => void) => void };
  farmSpots?: { forEach: (fn: (spot: RawFarmSpot, id: string) => void) => void };
  trashBins?: { forEach: (fn: (bin: RawTrashBin, id: string) => void) => void };
  corpses?: { forEach: (fn: (corpse: RawCorpse, id: string) => void) => void };
  bombs?: { forEach: (fn: (bomb: RawBomb, id: string) => void) => void };
  cameraLights?: { forEach: (fn: (light: { id: string; floor: string; x: number; y: number }, id: string) => void) => void };
  doors?: { forEach: (fn: (door: { id: string; open: boolean }, id: string) => void) => void };
  colds?: { forEach: (fn: (cold: { id: string; floor: string; x: number; y: number; at: number }, id: string) => void) => void };
  scorches?: { forEach: (fn: (scorch: { id: string; floor: string; room: string; at: number }, id: string) => void) => void };
  corpsePins?: { forEach: (fn: (c: { id: string; floor: string; x: number; y: number; place: string; name: string; reason: string; at: number }, id: string) => void) => void };
  bombRooms?: { forEach: (fn: (b: { id: string; floor: string; room: string; x: number; y: number; w: number; h: number; detonateAt: number }, id: string) => void) => void };
}

export const EMPTY_ROOM: RoomView = {
  phase: "LOBBY",
  mapId: "MANSION",
  iceMeltsAt: 0,
  playerKillMode: "FORBIDDEN",
  roomCode: "",
  playerKillUsed: false,
  phaseEndsAt: 0,
  blackout: false,
  deductionUsed: false,
  deductionMinNpc: 1,
  soundDirection: true,
  killWinDeaths: 5,
  deathCount: 0,
  deductionReadyAt: 0,
  votesCast: 0,
  winner: "",
  resultText: "",
  killerName: "",
  players: [],
  npcs: [],
  farmSpots: [],
  trashBins: [],
  corpses: [],
  bombs: [],
  cameraLights: [],
  doors: [],
  scorches: [],
  colds: [],
  bombRooms: [],
  corpsePins: [],
};

function asPhase(value: string | undefined): Phase {
  return PHASES.includes(value as Phase) ? (value as Phase) : "LOBBY";
}

function asGender(value: string): Gender | "" {
  return value === "MALE" || value === "FEMALE" ? value : "";
}

function asJob(value: string): JobId | "" {
  return (JOB_IDS as readonly string[]).includes(value) ? (value as JobId) : "";
}

function asFloor(value: string | undefined): FloorId {
  return (FLOOR_IDS as readonly string[]).includes(value ?? "") ? (value as FloorId) : "FLOOR_1";
}

function copySlots(raw: Iterable<RawSlot> | undefined): InventorySlotView[] {
  const list: InventorySlotView[] = [];
  if (!raw) return list;
  for (const item of raw) {
    list.push({
      uid: item.uid,
      itemId: item.itemId,
      usesLeft: item.usesLeft,
      equipped: Boolean(item.equipped),
    });
  }
  return list;
}

export function toRoomView(state: RawState | undefined): RoomView {
  if (!state) return EMPTY_ROOM;
  const players: PlayerView[] = [];
  const npcs: NpcView[] = [];
  const farmSpots: FarmSpotView[] = [];
  const trashBins: TrashBinView[] = [];
  const corpses: CorpseView[] = [];
  const bombs: BombView[] = [];
  const doors: DoorView[] = [];
  state.doors?.forEach((door, id) => {
    doors.push({ id: door.id || id, open: Boolean(door.open) });
  });

  state.npcs?.forEach((npc, id) => {
    npcs.push({
      id: npc.id || id,
      name: npc.name,
      gender: npc.gender === "FEMALE" ? "FEMALE" : "MALE",
      inSight: typeof npc.x === "number",
      floor: asFloor(npc.floor),
      x: npc.x,
      y: npc.y,
      patrol: Boolean(npc.patrol),
      isAlive: npc.isAlive !== false,
    });
  });

  state.farmSpots?.forEach((spot, id) => {
    farmSpots.push({
      id: spot.id || id,
      floor: asFloor(spot.floor),
      x: spot.x,
      y: spot.y,
      label: spot.label,
      stock: spot.stock,
      killerOnly: Boolean(spot.killerOnly),
    });
  });

  state.trashBins?.forEach((bin, id) => {
    trashBins.push({
      id: bin.id || id,
      itemsKnown: bin.items !== undefined,
      floor: asFloor(bin.floor),
      x: bin.x,
      y: bin.y,
      label: bin.label,
      items: copySlots(bin.items),
    });
  });

  state.corpses?.forEach((corpse, id) => {
    corpses.push({
      id: corpse.id || id,
      victimId: corpse.victimId,
      name: corpse.name,
      isNpc: Boolean(corpse.isNpc),
      gender: corpse.gender === "FEMALE" ? "FEMALE" : "MALE",
      inSight: typeof corpse.x === "number",
      floor: asFloor(corpse.floor),
      x: corpse.x,
      y: corpse.y,
      hasBloodPuddle: Boolean(corpse.hasBloodPuddle),
      droppedWeapon: corpse.droppedWeapon ?? "",
    });
  });

  const corpsePins: CorpsePinView[] = [];
  state.corpsePins?.forEach((c, id) => {
    corpsePins.push({ id: c.id || id, floor: asFloor(c.floor), x: c.x, y: c.y, place: c.place, name: c.name, reason: c.reason === "report" ? "report" : "auto", at: c.at });
  });
  const bombRooms: BombRoomView[] = [];
  state.bombRooms?.forEach((b, id) => {
    bombRooms.push({ id: b.id || id, floor: asFloor(b.floor), room: b.room, x: b.x, y: b.y, w: b.w, h: b.h, detonateAt: b.detonateAt });
  });
  const colds: ColdView[] = [];
  state.colds?.forEach((cold, id) => {
    colds.push({ id: cold.id || id, floor: asFloor(cold.floor), x: cold.x, y: cold.y, at: cold.at });
  });
  const scorches: ScorchView[] = [];
  state.scorches?.forEach((scorch, id) => {
    scorches.push({ id: scorch.id || id, floor: asFloor(scorch.floor), room: scorch.room, at: scorch.at });
  });

  state.bombs?.forEach((bomb, id) => {
    bombs.push({
      id: bomb.id || id,
      kind: bomb.kind === "remote_bomb" ? "remote_bomb" : "time_bomb",
      inSight: typeof bomb.x === "number",
      floor: asFloor(bomb.floor),
      x: bomb.x,
      y: bomb.y,
      detonateAt: bomb.detonateAt,
    });
  });

  const cameraLights: CameraLightView[] = [];
  state.cameraLights?.forEach((light, id) => {
    cameraLights.push({ id: light.id || id, inSight: typeof light.x === "number", floor: asFloor(light.floor), x: light.x, y: light.y });
  });

  state.players?.forEach((player, sessionId) => {
    players.push({
      sessionId: player.sessionId || sessionId,
      nickname: player.nickname,
      inSight: typeof player.x === "number",
      x: player.x,
      y: player.y,
      floor: asFloor(player.floor),
      color: player.color,
      hasMud: Boolean(player.hasMud),
      hasDust: Boolean(player.hasDust),
      hasBlood: Boolean(player.hasBlood),
      bloody: Boolean(player.bloody),
      stunned: Boolean(player.stunned),
      sprinting: Boolean(player.sprinting),
      isWet: Boolean(player.isWet),
      stamina: typeof player.stamina === "number" ? player.stamina : 100,
      exhausted: Boolean(player.exhausted),
      warp: Number(player.warp ?? 0),
      farmingUntil: player.farmingUntil ?? 0,
      isAlive: player.isAlive,
      isHost: player.isHost,
      connected: player.connected !== false,
      characterName: player.characterName,
      age: player.age,
      ageBand: Number(player.ageBand ?? -1),
      gender: asGender(player.gender),
      job: asJob(player.job),
      profileReady: player.profileReady,
      inventory: copySlots(player.inventory),
    });
  });

  return {
    phase: asPhase(state.phase),
    mapId: isMapId(state.mapId) ? state.mapId : "MANSION",
    iceMeltsAt: state.iceMeltsAt ?? 0,
    playerKillMode: isPlayerKillMode(state.playerKillMode) ? state.playerKillMode : "FORBIDDEN",
    roomCode: state.roomCode ?? "",
    playerKillUsed: Boolean(state.playerKillUsed),
    phaseEndsAt: state.phaseEndsAt ?? 0,
    blackout: Boolean(state.blackout),
    deductionUsed: Boolean(state.deductionUsed),
    deductionMinNpc: state.deductionMinNpc ?? 1,
    soundDirection: state.soundDirection ?? true,
    killWinDeaths: state.killWinDeaths ?? 5,
    deathCount: Number(state.deathCount ?? 0),
    deductionReadyAt: state.deductionReadyAt ?? 0,
    votesCast: state.votesCast ?? 0,
    winner: state.winner === "CITIZEN" || state.winner === "KILLER" ? state.winner : "",
    resultText: state.resultText ?? "",
    killerName: state.killerName ?? "",
    players,
    npcs,
    farmSpots,
    trashBins,
    corpses,
    bombs,
    cameraLights,
    doors,
    scorches,
    colds,
    bombRooms,
    corpsePins,
  };
}
