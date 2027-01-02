import { VISION_RADIUS, hasLineOfSight, zoneLabel, type FloorId } from "@mystery/shared";
import { CorpsePinState, type CorpseState, type PlayerState } from "../schema/GameState";
import { clueFor } from "./CorpseSystem";
import { sightBlockers } from "./DoorSystem";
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

/** 신고 거리: 시야 반경 안에 보이는 시체면 다가가지 않고도(피 안 묻게) 신고할 수 있다 */
export const REPORT_RADIUS = VISION_RADIUS;

/**
 * 신고 버튼(G): 같은 층, 반경 320px 안, 벽에 가리지 않은 시체를 신고한다.
 * corpseId 가 없거나 못 찾으면 가장 가까운 신고 안 된 시체를 고른다.
 */
export function reportCorpse(ctx: RoomContext, player: PlayerState, corpseId: unknown, now: number): string {
  if (!player.isAlive || ctx.state.phase !== "PLAYING") return "지금은 신고할 수 없습니다.";
  const blockers = sightBlockers(ctx.state, player.floor);
  const visible = (c: CorpseState) =>
    c.floor === player.floor &&
    Math.hypot(c.x - player.x, c.y - player.y) <= REPORT_RADIUS &&
    hasLineOfSight(player.floor as FloorId, player.x, player.y, c.x, c.y, blockers);
  let corpse = typeof corpseId === "string" ? ctx.state.corpses.get(corpseId) : undefined;
  if (corpse && (!visible(corpse) || ctx.state.corpsePins.has(corpse.id))) corpse = undefined;
  if (!corpse) {
    let best = Infinity;
    for (const c of ctx.state.corpses.values()) {
      if (ctx.state.corpsePins.has(c.id) || !visible(c)) continue;
      const d = Math.hypot(c.x - player.x, c.y - player.y);
      if (d < best) { best = d; corpse = c; }
    }
  }
  if (!corpse) return "주변에 신고할 시체가 없습니다. (이미 신고됐거나 보이지 않음)";
  pinCorpse(ctx, corpse, now, player);
  return `${corpse.name} 시체를 신고했습니다. 모두의 비상도(F6)에 위치가 표시됩니다.`;
}
