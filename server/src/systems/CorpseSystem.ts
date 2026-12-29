import { makeProfileClue } from "./ProfileClue";
import type { ItemId } from "@mystery/shared";
import { CorpseState, type GameState, type NpcState, type PlayerState } from "../schema/GameState";

export type KillTarget =
  | { kind: "npc"; npc: NpcState; name: string }
  | { kind: "player"; player: PlayerState; name: string };

/**
 * 시체 단서(흉기, 사망 시각, 살인마 몸 상태)는 서버 전용이다.
 * 클라이언트에 동기화하면 돋보기·시체상태·독판별이 무의미해진다.
 * 시체 id 는 프로세스 전체에서 유일하므로 모듈 전역 Map 으로 보관한다.
 */
export interface CorpseClue {
  weaponId: ItemId;
  diedAt: number;
  killerMud: boolean;
  killerDust: boolean;
  wiped: boolean;
  /** 근접 살인 때만 남는 범인 프로필 속성 흔적 (돋보기 [현장 추가 단서]) */
  profileLine?: string;
}

const clues = new Map<string, CorpseClue>();
let entitySeq = 1;

export function nextEntityId(prefix: string): string {
  return `${prefix}-${entitySeq++}`;
}

export function clueFor(corpseId: string): CorpseClue | undefined {
  return clues.get(corpseId);
}

export function forgetClues(corpseIds: Iterable<string>): void {
  for (const id of corpseIds) clues.delete(id);
}

/** 대상을 사망 처리하고 시체를 남긴다. */
export function killEntity(
  state: GameState,
  target: KillTarget,
  weaponId: ItemId,
  causesBleeding: boolean,
  now: number,
  killer?: PlayerState,
): CorpseState {
  const corpse = new CorpseState();
  corpse.id = nextEntityId("corpse");
  corpse.hasBloodPuddle = causesBleeding;
  if (target.kind === "npc") {
    target.npc.isAlive = false;
    corpse.victimId = target.npc.id;
    corpse.name = target.npc.name;
    corpse.gender = target.npc.gender;
    corpse.isNpc = true;
    corpse.floor = target.npc.floor;
    corpse.x = target.npc.x;
    corpse.y = target.npc.y;
  } else {
    target.player.isAlive = false;
    corpse.victimId = target.player.sessionId;
    corpse.name = target.name;
    corpse.gender = target.player.gender || "MALE";
    corpse.isNpc = false;
    corpse.floor = target.player.floor;
    corpse.x = target.player.x;
    corpse.y = target.player.y;
  }
  clues.set(corpse.id, {
    weaponId,
    diedAt: now,
    killerMud: Boolean(killer?.hasMud),
    killerDust: Boolean(killer?.hasDust),
    wiped: false,
    profileLine: makeProfileClue(weaponId, killer),
  });
  state.corpses.set(corpse.id, corpse);
  return corpse;
}
