import { zoneLabel, type FloorId } from "@mystery/shared";
import { CorpsePinState, type CorpseState, type PlayerState } from "../schema/GameState";
import { clueFor } from "./CorpseSystem";
import { displayName, type RoomContext } from "./RoomContext";

/**
 * 시체 위치 공개: 누가 시체를 처음 확인(신고)하면 바로, 아무도 신고하지 않으면 사망 60초 뒤(원작 사죄)
 * 모두의 비상도(F6)에 시체 위치가 표시되고 시스템 채팅으로 알린다. 추리대는 따로 열리지 않는다.
 */
export const CORPSE_AUTO_PIN_MS = 60_000;

export function pinCorpse(ctx: RoomContext, corpse: CorpseState, now: number, reporter?: PlayerState): boolean {
  if (ctx.state.corpsePins.has(corpse.id)) return false;
  const pin = new CorpsePinState();
  pin.id = corpse.id;
  pin.floor = corpse.floor;
  pin.x = Math.round(corpse.x);
  pin.y = Math.round(corpse.y);
  pin.place = zoneLabel(corpse.floor as FloorId, corpse.x, corpse.y);
  pin.name = corpse.name;
  pin.reason = reporter ? "report" : "auto";
  pin.at = now;
  ctx.state.corpsePins.set(corpse.id, pin);
  ctx.announcements.push(reporter
    ? `${displayName(reporter)}이(가) 시체를 신고했습니다: ${pin.place} (${corpse.name}). 비상도(F6)에 표시됩니다.`
    : `시체가 발견되었습니다: ${pin.place} (${corpse.name}). 비상도(F6)에 표시됩니다.`);
  return true;
}

/** 매 틱: 사망 60초가 지난 시체를 자동 공개 */
export function stepCorpsePins(ctx: RoomContext, now: number): void {
  if (ctx.state.phase !== "PLAYING") return;
  for (const corpse of ctx.state.corpses.values()) {
    if (ctx.state.corpsePins.has(corpse.id)) continue;
    const diedAt = clueFor(corpse.id)?.diedAt;
    if (diedAt !== undefined && now - diedAt >= CORPSE_AUTO_PIN_MS) pinCorpse(ctx, corpse, now);
  }
}
