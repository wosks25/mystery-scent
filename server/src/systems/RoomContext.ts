import type { GameState } from "../schema/GameState";
import type { BombLedger } from "./BombSystem";
import type { Camera } from "./CameraSystem";
import type { FloorId } from "@mystery/shared";
import type { PendingPoison } from "./WeaponSystem";

/** 특정 클라이언트에게만 보내는 메시지 */
export interface Outbound {
  to: string;
  type: string;
  payload: unknown;
}

export interface CoopRequest {
  policeId: string;
  slotUid: string;
  expires: number;
}

/** 총성·폭발·비명 (모두에게 알림, x·y 는 방향 표시용) */
export interface SoundAlert {
  kind: "GUNSHOT" | "EXPLOSION" | "SCREAM";
  floor: FloorId;
  /** 비명: 죽은 사람이 여성인지 */
  female?: boolean;
  x?: number;
  y?: number;
}

/** 방 하나의 서버 전용 데이터 묶음. (클라이언트 동기화 금지) */
export interface RoomContext {
  state: GameState;
  /** 이번 판을 시작한 인원 (도중에 나가도 줄지 않는다) */
  startPlayers: number;
  killers: Map<string, boolean>;
  hadBloodEver: Set<string>;
  bloodGrace: Map<string, number>;
  poisons: Map<string, PendingPoison>;
  bombs: BombLedger;
  /** 세탁기 사용 시각 기록 (주부 패시브) */
  laundryLog: number[];
  /** 대상 sessionId → 경찰 협조요청 */
  coop: Map<string, CoopRequest>;
  /** 투표자 sessionId → 지목 대상 sessionId */
  votes: Map<string, string>;
  fuseReadyAt: { value: number };
  /** 전체 방송할 시스템 공지 (GameRoom 이 매 틱 비운다) */
  announcements: string[];
  /** 살인마 sessionId → 다음 살해 가능 시각 */
  killCooldown: Map<string, number>;
  /** 손전등 켠 플레이어 → 끝나는 시각 (서버 시야 계산용) */
  flashlightUntil: Map<string, number>;
  /** 살인 직후 은신 선택 기회 마감 시각 */
  stealthOffers: Map<string, number>;
  /** 은신 중인 살인마 → 은신 종료 시각 (다른 생존자에게 위치 미전송, 감시 핑에는 표시) */
  stealthUntil: Map<string, number>;
  stealReadyAt: Map<string, number>;
  /** 옷 젖음 남은 건조 시간(ms) */
  wetLeft: Map<string, number>;
  surveillanceReadyAt: Map<string, number>;
  /** 후추스프레이로 멈춘 플레이어 → 풀리는 시각 */
  frozenUntil: Map<string, number>;
  /** 학생 전력 질주 → 끝나는 시각 */
  sprintUntil: Map<string, number>;
  bracelets: Bracelet[];
  /** 설치된 감시카메라 (서버 전용: 주인은 공유 상태에 넣지 않는다) */
  cameras: Camera[];
  /** 감시카메라로 보는 중인 플레이어 → 카메라 id */
  cameraViews: Map<string, string>;
}

export interface Bracelet {
  ownerId: string;
  targetId: string;
  until: number;
  nextAt: number;
}

export interface ActionResult {
  notice: string;
  alerts: SoundAlert[];
  out: Outbound[];
}

export function result(notice: string, out: Outbound[] = [], alerts: SoundAlert[] = []): ActionResult {
  return { notice, alerts, out };
}

export function clueOut(to: string, text: string, now: number, silent = false): Outbound {
  return { to, type: "clue", payload: { text, at: now, silent } };
}

/** 나에게만 들리는 효과음 (파밍 성공·물소리·빈 총) */
export function sfxOut(to: string, cue: "PICKUP" | "WATER" | "EMPTY"): Outbound {
  return { to, type: "sfx", payload: { cue } };
}

export function displayName(p: { characterName: string; nickname: string }): string {
  return p.characterName || p.nickname;
}
