import { schema, t, type SchemaType } from "@colyseus/schema";

/**
 * 서버 권위 시야 (StateView) 등급
 * - 태그 없음: 모두에게 전송
 * - .view()          : 시야 안에 있을 때만 (VisionSystem 이 매 틱 add/remove)
 * - .view(OWNER_TAG) : 본인에게만
 */
export const OWNER_TAG = 1;

export const ItemSlotState = schema({
  uid: t.string().default(""),
  itemId: t.string().default(""),
  usesLeft: t.number().default(-1),
  equipped: t.boolean().default(false),
}, "ItemSlotState");
export type ItemSlotState = SchemaType<typeof ItemSlotState>;

export const PlayerState = schema({
  sessionId: t.string().default(""),
  nickname: t.string().default(""),
  x: t.number().default(0).view(),
  y: t.number().default(0).view(),
  floor: t.string().default("FLOOR_1").view(),
  color: t.string().default("#38bdf8"),
  hasMud: t.boolean().default(false).view(OWNER_TAG),
  hasDust: t.boolean().default(false).view(OWNER_TAG),
  hasBlood: t.boolean().default(false).view(OWNER_TAG),
  isWet: t.boolean().default(false).view(OWNER_TAG),
  /** 달리기 스태미너 0~100 (정수로만 바꿔 전송량을 줄인다) */
  stamina: t.number().default(100).view(OWNER_TAG),
  /** 스태미너를 다 써서 가득 찰 때까지 못 달리는 상태 */
  exhausted: t.boolean().default(false).view(OWNER_TAG),
  /** 몸에 피가 묻어 남에게도 보이는지 (시야 안 사람에게만 전송). hasBlood 를 매 틱 따라간다 */
  bloody: t.boolean().default(false).view(),
  /** 후추스프레이를 맞아 멈춘 상태 (보이는 사람에게 표시) */
  stunned: t.boolean().default(false).view(),
  /** 학생 전력 질주 중 (보이는 사람에게 발소리가 크게 들림) */
  sprinting: t.boolean().default(false).view(),
  /** 서버가 위치를 강제로 옮길 때마다 1 증가 (클라이언트 예측 초기화 신호) */
  warp: t.number().default(0).view(OWNER_TAG),
  farmingUntil: t.number().default(0).view(OWNER_TAG),
  isAlive: t.boolean().default(true),
  isHost: t.boolean().default(false),
  /** 접속 중인지. 끊기면 false 가 되고 30초 안에 돌아오지 않으면 나간 것으로 처리한다 */
  connected: t.boolean().default(true),
  characterName: t.string().default(""),
  age: t.number().default(0).view(OWNER_TAG),
  /** 겉모습용 나이대 (공개): -1 로비, 0=26세 이하, 1=27~36, 2=37~46, 3=47세 이상 */
  ageBand: t.number().default(-1),
  gender: t.string().default(""),
  job: t.string().default("").view(OWNER_TAG),
  profileReady: t.boolean().default(false),
  inventory: t.array(ItemSlotState).view(OWNER_TAG),
}, "PlayerState");
export type PlayerState = SchemaType<typeof PlayerState>;

export const NpcState = schema({
  id: t.string().default(""),
  name: t.string().default(""),
  /** 겉모습용 성별 (공개) */
  gender: t.string().default("MALE"),
  floor: t.string().default("FLOOR_1").view(),
  x: t.number().default(0).view(),
  y: t.number().default(0).view(),
  patrol: t.boolean().default(false),
  isAlive: t.boolean().default(true),
}, "NpcState");
export type NpcState = SchemaType<typeof NpcState>;

export const FarmSpotState = schema({
  id: t.string().default(""),
  floor: t.string().default("FLOOR_1"),
  x: t.number().default(0),
  y: t.number().default(0),
  label: t.string().default(""),
  stock: t.number().default(0),
  /** 살인마만 뒤질 수 있는 지점 (원작: 공구상자·체육창고) */
  killerOnly: t.boolean().default(false),
}, "FarmSpotState");
export type FarmSpotState = SchemaType<typeof FarmSpotState>;

export const TrashBinState = schema({
  id: t.string().default(""),
  floor: t.string().default("FLOOR_1"),
  x: t.number().default(0),
  y: t.number().default(0),
  label: t.string().default(""),
  items: t.array(ItemSlotState).view(),
}, "TrashBinState");
export type TrashBinState = SchemaType<typeof TrashBinState>;

export const CorpseState = schema({
  id: t.string().default(""),
  victimId: t.string().default(""),
  name: t.string().default(""),
  isNpc: t.boolean().default(false),
  /** 시체 그림용 성별 (공개) */
  gender: t.string().default("MALE"),
  floor: t.string().default("FLOOR_1").view(),
  x: t.number().default(0).view(),
  y: t.number().default(0).view(),
  hasBloodPuddle: t.boolean().default(false).view(),
  droppedWeapon: t.string().default("").view(),
}, "CorpseState");
export type CorpseState = SchemaType<typeof CorpseState>;

export const BombState = schema({
  id: t.string().default(""),
  kind: t.string().default("time_bomb").view(),
  floor: t.string().default("FLOOR_1").view(),
  x: t.number().default(0).view(),
  y: t.number().default(0).view(),
  detonateAt: t.number().default(0).view(),
}, "BombState");
export type BombState = SchemaType<typeof BombState>;

/** 폭발로 그을린 방 (모두에게 공개: 폭발음은 원래 모두 듣는다). 판이 끝나면 지워진다. */
/** 감시카메라의 깜빡이는 붉은 점 (시야 안이면 누구나 본다). 주인은 알려주지 않는다. */
export const CameraLightState = schema({
  id: t.string().default(""),
  floor: t.string().default("FLOOR_1").view(),
  x: t.number().default(0).view(),
  y: t.number().default(0).view(),
}, "CameraLightState");
export type CameraLightState = SchemaType<typeof CameraLightState>;

export const ScorchState = schema({
  id: t.string().default(""),
  floor: t.string().default("FLOOR_1"),
  room: t.string().default(""),
  /** 폭발 시각 (불길·연기 연출용) */
  at: t.number().default(0),
}, "ScorchState");
export type ScorchState = SchemaType<typeof ScorchState>;

/** 드라이아이스가 터진 자리 (모두에게 공개: 한동안 바닥에 냉기 안개가 깔린다). 판이 끝나면 지워진다. */
export const ColdState = schema({
  id: t.string().default(""),
  floor: t.string().default("FLOOR_1"),
  x: t.number().default(0),
  y: t.number().default(0),
  at: t.number().default(0),
}, "ColdState");
export type ColdState = SchemaType<typeof ColdState>;

/** 모두의 지도에 공개된 시체 위치 (신고 또는 사망 60초 뒤) */
export const CorpsePinState = schema({
  id: t.string().default(""),
  floor: t.string().default("FLOOR_1"),
  x: t.number().default(0),
  y: t.number().default(0),
  place: t.string().default(""),
  name: t.string().default(""),
  /** report: 신고 / auto: 60초 뒤 자동 */
  reason: t.string().default("auto"),
  at: t.number().default(0),
}, "CorpsePinState");
export type CorpsePinState = SchemaType<typeof CorpsePinState>;

/** 폭탄이 설치된 방 (모두에게 공개: 방이 빨갛게 깜빡이고 삐삐 소리가 난다). 설치자는 알려주지 않는다. */
export const BombRoomState = schema({
  id: t.string().default(""),
  floor: t.string().default("FLOOR_1"),
  room: t.string().default(""),
  x: t.number().default(0),
  y: t.number().default(0),
  w: t.number().default(0),
  h: t.number().default(0),
  /** 시한폭탄이면 터지는 시각, 원격폭탄만 있으면 0 */
  detonateAt: t.number().default(0),
}, "BombRoomState");
export type BombRoomState = SchemaType<typeof BombRoomState>;

export const DoorState = schema({
  id: t.string().default(""),
  open: t.boolean().default(false),
}, "DoorState");
export type DoorState = SchemaType<typeof DoorState>;

export const GameState = schema({
  phase: t.string().default("LOBBY"),
  /** 방장이 로비에서 고른 맵: MANSION | HYANGSU | SAJOE */
  mapId: t.string().default("MANSION"),
  /** 퓨즈에 올려진 얼음이 녹아 정전되는 시각 (0이면 없음) */
  iceMeltsAt: t.number().default(0),
  playerKillMode: t.string().default("FORBIDDEN"),
  roomCode: t.string().default(""),
  playerKillUsed: t.boolean().default(false),
  /** PLAYING: 첫 살인 제한 시각(0이면 해제) / DEDUCTION: 투표 마감 / RESULT: 로비 복귀 시각 */
  phaseEndsAt: t.number().default(0),
  blackout: t.boolean().default(false),
  deductionUsed: t.boolean().default(false),
  deductionMinNpc: t.number().default(1),
  /** 소리 방향 표시 (방장이 로비에서 켜고 끔) */
  soundDirection: t.boolean().default(true),
  killWinDeaths: t.number().default(5),
  /** 지금까지 죽은 NPC+플레이어 수 (공개). 시야와 상관없이 모두에게 바로 보인다. */
  deathCount: t.number().default(0),
  deductionReadyAt: t.number().default(0),
  votesCast: t.number().default(0),
  winner: t.string().default(""),
  resultText: t.string().default(""),
  /** RESULT 단계에서만 채워진다. */
  killerName: t.string().default(""),
  players: t.map(PlayerState),
  npcs: t.map(NpcState),
  farmSpots: t.map(FarmSpotState),
  trashBins: t.map(TrashBinState),
  corpses: t.map(CorpseState),
  bombs: t.map(BombState),
  cameraLights: t.map(CameraLightState),
  doors: t.map(DoorState),
  scorches: t.map(ScorchState),
  colds: t.map(ColdState),
  bombRooms: t.map(BombRoomState),
  corpsePins: t.map(CorpsePinState),
}, "GameState");
export type GameState = SchemaType<typeof GameState>;
