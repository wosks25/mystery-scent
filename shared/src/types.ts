/**
 * 층 id. 맵마다 층 이름표가 따로 있어 세 맵이 한 데이터에 함께 실린다. 한 판은 고른 맵의 층만 쓴다.
 * - 현재 맵(맨션): OUTDOOR · FLOOR_1~4 · ROOFTOP
 * - 향수(바닷가 펜션): H_F1~3 · H_OUT(해변) · H_SHIP(여객선)
 * - 사죄(학교): S_F1~4 · S_OUT(운동장)
 */
export const FLOOR_IDS = [
  "OUTDOOR", "FLOOR_1", "FLOOR_2", "FLOOR_3", "FLOOR_4", "ROOFTOP",
  "H_F1", "H_F2", "H_F3", "H_OUT", "H_SHIP",
  "S_F1", "S_F2", "S_F3", "S_F4", "S_OUT",
] as const;
export type FloorId = (typeof FLOOR_IDS)[number];

export const MAP_IDS = ["MANSION", "HYANGSU", "SAJOE"] as const;
export type MapId = (typeof MAP_IDS)[number];

export const PHASES = ["LOBBY", "PLAYING", "DEDUCTION", "RESULT"] as const;
export type Phase = (typeof PHASES)[number];

export const PLAYER_KILL_MODES = ["FORBIDDEN", "ALLOWED"] as const;
export type PlayerKillMode = (typeof PLAYER_KILL_MODES)[number];

export const GENDERS = ["MALE", "FEMALE"] as const;
export type Gender = (typeof GENDERS)[number];

export const JOB_IDS = [
  "DOCTOR",
  "POLICE",
  "MED_STUDENT",
  "DETECTIVE",
  "REPORTER",
  "OFFICE_WORKER",
  "HOUSEWIFE",
  "STUDENT",
  "SOLDIER",
  "FORENSIC",
  "MECHANIC",
] as const;
export type JobId = (typeof JOB_IDS)[number];

export const CHAT_CHANNELS = ["SURVIVOR", "GHOST", "SYSTEM", "WHISPER"] as const;
export type ChatChannel = (typeof CHAT_CHANNELS)[number];

export interface JobDef {
  id: JobId;
  name: string;
  genders: readonly Gender[];
  ageRange: readonly [number, number];
  passive: string;
  color: string;
}

export interface Profile {
  characterName: string;
  age: number;
  gender: Gender;
  job: JobId;
}

export interface InventorySlotView {
  uid: string;
  itemId: string;
  usesLeft: number;
  equipped: boolean;
}

export interface PlayerView {
  /** 서버 시야(StateView) 안이라 위치를 알고 있으면 true */
  inSight: boolean;
  sessionId: string;
  nickname: string;
  x: number;
  y: number;
  floor: FloorId;
  color: string;
  isAlive: boolean;
  isHost: boolean;
  /** 접속 중이면 true. 끊기면 30초 동안 false 로 남아 있다가 사라진다 */
  connected: boolean;
  characterName: string;
  age: number;
  /** 겉모습 나이대 (공개, -1=로비) */
  ageBand: number;
  gender: Gender | "";
  job: JobId | "";
  profileReady: boolean;
  hasMud: boolean;
  hasDust: boolean;
  hasBlood: boolean;
  /** 몸에 피가 묻어 남에게 보이는지 (시야 안) */
  bloody: boolean;
  /** 후추스프레이를 맞아 멈춘 상태 */
  stunned: boolean;
  /** 학생 전력 질주 중 */
  sprinting: boolean;
  /** 세탁 후 옷이 젖어 있음 (본인만 수신) */
  isWet: boolean;
  stamina: number;
  exhausted: boolean;
  /** 서버 강제 이동(스폰·계단·엘리베이터) 번호. 본인만 수신 */
  warp: number;
  farmingUntil: number;
  inventory: InventorySlotView[];
}

export interface NpcView {
  /** 서버 시야(StateView) 안이라 위치를 알고 있으면 true */
  inSight: boolean;
  id: string;
  name: string;
  gender: Gender;
  floor: FloorId;
  x: number;
  y: number;
  patrol: boolean;
  isAlive: boolean;
}

export interface FarmSpotView {
  id: string;
  floor: FloorId;
  x: number;
  y: number;
  label: string;
  stock: number;
  /** 살인마만 뒤질 수 있는 지점 */
  killerOnly: boolean;
}

export interface TrashBinView {
  /** 시야 안이라 내용물을 받은 경우 true */
  itemsKnown: boolean;
  id: string;
  floor: FloorId;
  x: number;
  y: number;
  label: string;
  items: InventorySlotView[];
}

export interface CorpseView {
  /** 서버 시야(StateView) 안이라 위치를 알고 있으면 true */
  inSight: boolean;
  id: string;
  victimId: string;
  name: string;
  isNpc: boolean;
  gender: Gender;
  floor: FloorId;
  x: number;
  y: number;
  hasBloodPuddle: boolean;
  /** 총기를 다 쓰고 시체 옆에 버린 무기 id (없으면 "") */
  droppedWeapon: string;
}

/** 폭발로 그을린 방 */
/** 모두의 지도에 공개된 시체 위치 */
export interface CorpsePinView {
  id: string;
  floor: FloorId;
  x: number;
  y: number;
  place: string;
  name: string;
  reason: "report" | "auto";
  at: number;
}

/** 폭탄이 설치된 방 (공개) */
export interface BombRoomView {
  id: string;
  floor: FloorId;
  room: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 시한폭탄 폭발 시각, 원격폭탄만 있으면 0 */
  detonateAt: number;
}

/** 드라이아이스가 터진 자리 (냉기 안개 연출) */
export interface ColdView {
  id: string;
  floor: FloorId;
  x: number;
  y: number;
  /** 터진 시각 (ms) */
  at: number;
}

export interface ScorchView {
  id: string;
  floor: FloorId;
  room: string;
  /** 폭발 시각 (ms) */
  at: number;
}

export interface BombView {
  /** 서버 시야(StateView) 안이라 위치를 알고 있으면 true */
  inSight: boolean;
  id: string;
  kind: "time_bomb" | "remote_bomb";
  floor: FloorId;
  x: number;
  y: number;
  detonateAt: number;
}

/** 감시카메라의 깜빡이는 붉은 점 (주인은 알 수 없다) */
export interface CameraLightView {
  inSight: boolean;
  id: string;
  floor: FloorId;
  x: number;
  y: number;
}

export interface DoorView {
  id: string;
  open: boolean;
}

export interface RoomView {
  phase: Phase;
  /** 방장이 고른 맵 */
  mapId: MapId;
  /** 퓨즈에 얼음이 놓여 있으면 녹는 시각, 없으면 0 */
  iceMeltsAt: number;
  playerKillMode: PlayerKillMode;
  roomCode: string;
  playerKillUsed: boolean;
  phaseEndsAt: number;
  /** 정전 중이면 true. 누군가 차단기를 올릴 때까지 유지된다. */
  blackout: boolean;
  /** 한 게임당 1회뿐인 추리를 이미 썼는지 */
  deductionUsed: boolean;
  /** 추리대가 열리는 사망 수, NPC+플레이어 합산 (방장 설정 1~3). 필드 이름은 호환을 위해 유지 */
  deductionMinNpc: number;
  /** 소리 방향 표시 (방장 설정, 끄면 총성·폭발·비명의 위치를 보내지 않음) */
  soundDirection: boolean;
  /** NPC+플레이어 합산 사망이 이 수에 닿으면 살인마 승리 */
  killWinDeaths: number;
  /** 지금까지 죽은 NPC+플레이어 수 (전원 공개) */
  deathCount: number;
  deductionReadyAt: number;
  votesCast: number;
  winner: "" | "CITIZEN" | "KILLER";
  resultText: string;
  killerName: string;
  players: PlayerView[];
  npcs: NpcView[];
  farmSpots: FarmSpotView[];
  trashBins: TrashBinView[];
  corpses: CorpseView[];
  bombs: BombView[];
  cameraLights: CameraLightView[];
  scorches: ScorchView[];
  colds: ColdView[];
  bombRooms: BombRoomView[];
  corpsePins: CorpsePinView[];
  doors: DoorView[];
}

/** 원격폭탄 위치는 설치자 본인에게만 개인 메시지로 전달한다. */
/** 발자국: [x, y, 종류(0 피·1 흙·2 물), 방향(도), 흐려진 정도 0~100] */
export interface FootprintMessage {
  prints: Array<[number, number, 0 | 1 | 2, number, number]>;
}

export interface MyBombMessage {
  bomb: { floor: FloorId; x: number; y: number } | null;
}

/** 내가 설치한 감시카메라 (설치자 본인에게만 전달) */
export interface MyCamera {
  id: string;
  floor: FloorId;
  x: number;
  y: number;
}

export interface MyCamerasMessage {
  cameras: MyCamera[];
}

/** 지금 보고 있는 감시카메라. null 이면 내 시야로 돌아온다. */
export interface CameraViewMessage {
  camera: MyCamera | null;
}

/** 추리 수첩에 자동 기록되는 조사 결과 */
export interface ClueMessage {
  text: string;
  at: number;
  /** true 면 알림 소리를 내지 않는다 (전자팔찌 정기 기록 등) */
  silent?: boolean;
}

export interface FriskResultMessage {
  targetName: string;
  items: string[];
  until: number;
}

export interface CoopRequestMessage {
  fromName: string;
  expires: number;
}

export interface SurveillanceMessage {
  until: number;
  pings: Array<{ floor: FloorId; x: number; y: number }>;
}

/** 살인 직후 은신 선택 기회 / 은신 상태 (살인마 본인에게만) */
export interface StealthMessage {
  offerUntil: number;
  stealthUntil: number;
}

/** 살인 쿨타임은 살인마 본인에게만 개인 메시지로 알린다. */
export interface KillCooldownMessage {
  until: number;
}

export interface FlashlightMessage {
  until: number;
}

export interface IdentityMessage {
  isKiller: boolean;
}

/** 효과음 신호. 총성·폭발·비명은 모두에게(같은 층이면 크게), 엘리베이터는 근처 사람에게. */
export interface SoundMessage {
  kind: "GUNSHOT" | "EXPLOSION" | "SCREAM" | "ELEVATOR";
  /** 같은 층에서 난 소리인지 (다른 층이면 작게 들린다) */
  sameFloor: boolean;
  /** 비명: 죽은 사람이 여성이면 true (여자·남자 비명 구분) */
  female?: boolean;
  /** 소리가 난 곳 (방향 표시용) */
  floor?: FloorId;
  x?: number;
  y?: number;
}

/** 나에게만 들리는 효과음 신호 (파밍 성공, 물소리, 빈 총) */
export interface SfxCueMessage {
  cue: "PICKUP" | "WATER" | "EMPTY";
}

export interface ChatMessage {
  channel: ChatChannel;
  sender: string;
  text: string;
  at: number;
}

export interface NoticeMessage {
  text: string;
}

export const ARENA = { width: 1200, height: 800 } as const;
export const PLAYER_SIZE = 32;
export const BASE_SPEED = 160;
export const STUDENT_SPEED_BONUS = 1.05;
export const MAX_PLAYERS = 10;
/** 시작 최소 인원. 기획은 4~6인이지만 2창 테스트를 위해 2명부터 허용 (1명이면 시민이 없어 즉시 종료됨) */
export const MIN_PLAYERS = 2;
export const NICKNAME_MAX = 10;
export const CHAT_MAX = 80;

export const PLAYER_COLORS = ["#38bdf8", "#f472b6", "#facc15", "#34d399", "#fb7185", "#a78bfa", "#fb923c", "#2dd4bf", "#e2e8f0", "#a3e635"] as const;

export const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function isRoomCode(value: string): boolean {
  return new RegExp(`^[${ROOM_CODE_CHARS}]{4}$`).test(value);
}

export function makeRoomCode(): string {
  let code = "";
  for (let i = 0; i < 4; i += 1) {
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return code;
}

export function sanitizeNickname(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim().slice(0, NICKNAME_MAX) : "";
  return text || "손님";
}

export function isPlayerKillMode(value: unknown): value is PlayerKillMode {
  return value === "FORBIDDEN" || value === "ALLOWED";
}

export function killModeLabel(mode: PlayerKillMode): string {
  return mode === "FORBIDDEN" ? "플레이어 살인 금지" : "플레이어 살인 가능 (군인·총기 소지자 근접 면역)";
}

export function genderLabel(gender: Gender | ""): string {
  if (gender === "MALE") return "남성";
  if (gender === "FEMALE") return "여성";
  return "-";
}
