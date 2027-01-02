import type { GraphicsQuality } from "./graphicsPref";
import type {
  CameraViewMessage,
  CctvFeed,
  FootprintMessage,
  ChatMessage,
  ClueMessage,
  CoopRequestMessage,
  FlashlightMessage,
  FloorId,
  MapId,
  FriskResultMessage,
  IdentityMessage,
  KillCooldownMessage,
  StealthMessage,
  MyBombMessage,
  MyCamerasMessage,
  NoticeMessage,
  PlayerKillMode,
  RoomView,
  SoundMessage,
  SfxCueMessage,
  SurveillanceMessage,
  TutorialMessage,
  TutorialRole,
} from "@mystery/shared";

export interface NearbyPortal {
  id: string;
  kind: "left" | "right" | "elevator" | "gate";
  label: string;
  floor: FloorId;
}

export type NearbyTarget =
  | { type: "portal"; portal: NearbyPortal; label: string }
  | { type: "farm"; spotId: string; label: string; stock: number }
  | { type: "trash"; binId: string; label: string }
  | { type: "corpse"; corpseId: string; label: string; hasBloodPuddle: boolean }
  | { type: "landmark"; kind: "deduction" | "laundry" | "fuse" | "breaker" | "sink" | "cctv"; label: string }
  | { type: "camera"; cameraId: string; label: string }
  | { type: "furniture"; furnitureId: string; label: string }
  | { type: "npc"; npcId: string; label: string };

export interface SelectedActor {
  type: "npc" | "player";
  id: string;
  name: string;
}

export interface BusEvents {
  state: RoomView;
  session: { sessionId: string };
  identity: IdentityMessage;
  chat: ChatMessage;
  notice: NoticeMessage;
  myBomb: MyBombMessage;
  /** 내가 설치한 감시카메라 목록 */
  myCameras: MyCamerasMessage;
  /** 감시카메라 시점 시작·바꿈·끝(null) */
  cameraView: CameraViewMessage;
  /** 감시카메라 보기 (null 이면 내 시야로) */
  "ui:cameraView": { cameraId: string | null };
  "ui:takeCamera": { cameraId: string };
  clue: ClueMessage;
  friskResult: FriskResultMessage;
  coopRequest: CoopRequestMessage;
  surveillance: SurveillanceMessage;
  flashlight: FlashlightMessage;
  /** 후추스프레이를 맞음: ms 동안 못 움직임 */
  frozen: { ms: number };
  killCooldown: KillCooldownMessage;
  stealth: StealthMessage;
  sound: SoundMessage;
  sfx: SfxCueMessage;
  /** 효과음 켜기/끄기 (설정은 이 브라우저에 저장) */
  "ui:muted": boolean;
  /** 전체 음량 0~1 */
  "ui:volume": number;
  /** 발소리 음량 배율 0~1 */
  "ui:stepVolume": number;
  /** 휴대폰 [달리기] 버튼 켜기/끄기 */
  "ui:runToggle": boolean;
  /** 달리기 키 상태가 바뀜 → 서버에 보냄 */
  "ui:run": { on: boolean };
  /** 그래픽 품질 (high: 색보정·조명·파티클 켬 / low: 끔) */
  "graphics:setQuality": GraphicsQuality;
  /** 글씨·아이템 칸 크기 설정이 바뀜 */
  "ui:scale": { ui: number; item: number };
  "net:status": { status: "idle" | "connecting" | "inroom" | "error"; error?: string; detail?: string };
  /** 연결이 끊겨 다시 연결하는 중인지 */
  "net:reconnecting": boolean;
  /** 내 예측 위치 → 서버 검증 (warp: 서버 강제 이동 번호) */
  pos: { x: number; y: number; floor: string; warp: number };
  "ui:toggleProfile": null;
  "ui:chatFocus": boolean;
  "ui:create": { nickname: string };
  "ui:join": { nickname: string; code: string };
  "ui:setKillMode": PlayerKillMode;
  "ui:start": null;
  "ui:chat": { text: string; whisper?: boolean };
  "ui:rename": { nickname: string };
  /** 살인마 지도: 열면 NPC 실시간 위치 받기 시작 */
  "ui:radar": { on: boolean };
  /** 몸상태 확인 (T키, 모두) */
  "ui:bodyCheck": { targetId: string };
  bodyCheckCooldown: { until: number };
  /** 직업 Q 능력 쿨타임 (-1 이면 이번 판에 다 씀) */
  jobSkillCooldown: { until: number };
  /** 학생 전력 질주: ms 동안 빨라짐 */
  sprint: { ms: number };
  radar: { npcs: { id: string; floor: string; x: number; y: number }[] };
  "ui:setAlive": { alive: boolean };
  "ui:leave": null;
  "ui:travel": { portalId: string; destFloor: FloorId };
  "ui:farm": { spotId: string };
  "ui:trashDrop": { binId: string; slotUid: string };
  "ui:trashTake": { binId: string; slotUid: string };
  "ui:useItem": { slotUid: string; targetType: "npc" | "player" | "corpse" | "slot" | "none"; targetId: string };
  "ui:inspectCorpse": { corpseId: string };
  /** 시야 안의 시체 신고 (다가가지 않아도 됨) */
  "ui:reportCorpse": { corpseId: string };
  /** 순찰 NPC에게 말 걸기 */
  "ui:talkNpc": { npcId: string };
  /** 튜토리얼 시작: 혼자 하는 연습방에 들어간다 */
  "ui:tutorial": { role: TutorialRole };
  "ui:tutorialSkip": null;
  /** 연습방에서 지금 할 일 (연습방이 아니면 null) */
  tutorial: TutorialMessage | null;
  /** CCTV: floor 로 보기·층 바꾸기, off 로 끄기 */
  "ui:cctv": { floor?: string; off?: boolean };
  cctv: CctvFeed;
  cctvStop: { reason: string };
  /** 직업 Q 능력 (정비공 원격 퓨즈 · 학생 전력 질주 · 기자 긴급 속보) */
  "ui:jobSkill": null;
  /** 방장: 로비에서 내보내기 */
  "ui:kick": { sessionId: string };
  /** 살인마: 첫 살인 전 1번 역할 포기 */
  "ui:forfeit": null;
  /** 유령 관전 대상 (null 이면 내 유령 시점) */
  "ui:spectate": { targetId: string | null };
  footprints: FootprintMessage;
  "ui:wash": null;
  "ui:fuse": null;
  "ui:breaker": null;
  "ui:sink": null;
  "ui:give": { targetId: string; slotUid: string };
  "ui:steal": { targetId: string };
  "ui:stealth": null;
  "ui:setDeductionMin": { value: number };
  "ui:setSoundDirection": { value: boolean };
  "ui:setMap": { mapId: MapId };
  /** 모바일 가상 조이스틱 축 (-1~1) */
  "ui:joystick": { x: number; y: number };
  "ui:togglePanel": null;
  "ui:callDeduction": null;
  "ui:vote": { targetId: string };
  "ui:coopReply": { accept: boolean };
  nearby: NearbyTarget | null;
  selected: SelectedActor | null;
  "ui:interact": null;
  "game:ready": null;
}

type Handler<T> = (payload: T) => void;

class EventBus {
  private handlers = new Map<keyof BusEvents, Set<Handler<never>>>();

  on<K extends keyof BusEvents>(type: K, handler: Handler<BusEvents[K]>): () => void {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    const wrapped = handler as Handler<never>;
    set.add(wrapped);
    return () => set.delete(wrapped);
  }

  emit<K extends keyof BusEvents>(type: K, payload: BusEvents[K]): void {
    const set = this.handlers.get(type);
    if (!set) return;
    for (const handler of [...set]) handler(payload as never);
  }
}

export const eventBus = new EventBus();
