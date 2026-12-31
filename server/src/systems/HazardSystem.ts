import { FLOOR_LABEL } from "@mystery/shared";
import type { GameState } from "../schema/GameState";
import { stepTimeBombs, type BombLedger } from "./BombSystem";
import { killEntity } from "./CorpseSystem";
import type { PendingPoison, SoundAlert } from "./WeaponSystem";

/** 시간차로 발동하는 위험: 독 발현, 시한폭탄·드라이아이스 */
export function stepHazards(args: {
  state: GameState;
  now: number;
  poisons: Map<string, PendingPoison>;
  bombs: BombLedger;
}): SoundAlert[] {
  const { state, now, poisons, bombs } = args;
  // 추리 투표가 시작되면 아무도 죽지 않는다 (투표가 끝나면 판도 끝난다)
  const deadly = state.phase === "PLAYING";
  for (const [key, item] of [...poisons.entries()]) {
    if (!deadly || now < item.killAt) continue;
    poisons.delete(key);
    const killer = state.players.get(item.killerId);
    if (item.targetType === "npc") {
      const npc = state.npcs.get(item.targetId);
      if (npc && npc.isAlive) killEntity(state, { kind: "npc", npc, name: npc.name }, item.weaponId, false, now, killer);
    } else {
      const player = state.players.get(item.targetId);
      if (player && player.isAlive) {
        killEntity(state, { kind: "player", player, name: player.characterName || player.nickname }, item.weaponId, false, now, killer);
      }
    }
  }
  return stepTimeBombs(state, bombs, now);
}

export function formatAlert(alert: SoundAlert, isReporter: boolean): string {
  const base = alert.kind === "GUNSHOT"
    ? "어디선가 총성이 울렸습니다!"
    : alert.kind === "EXPLOSION"
      ? "건물 안에서 강한 폭발음이 울렸습니다!"
      : "어디선가 날카로운 비명이 들렸습니다!";
  return isReporter ? `[기자 특보 · ${FLOOR_LABEL[alert.floor]}] ${base}` : base;
}

