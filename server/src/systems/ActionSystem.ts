import { usePepper } from "./PepperSystem";
import { pinCorpse } from "./CorpsePinSystem";
import { INVESTIGATE_RADIUS, ITEMS, hasLineOfSight, isItemId, type FloorId } from "@mystery/shared";
import type { PlayerState } from "../schema/GameState";
import { sightBlockers } from "./DoorSystem";
import { useFlashlight, useSurveillance } from "./FacilitySystem";
import { useFrisk } from "./FriskSystem";
import { consume, useOnBody, useOnCorpse } from "./InvestigationSystem";
import { useBracelet } from "./BodyStateSystem";
import { useCamera } from "./CameraSystem";
import { useIce } from "./IceFuseSystem";
import { toggleRaincoat } from "./ItemSystem";
import { result, sfxOut, type ActionResult, type RoomContext } from "./RoomContext";
import { useMurderWeapon } from "./WeaponSystem";

const CORPSE_TOOLS = new Set(["magnifier", "corpse_state", "poison_test", "evidence_bag", "coagulant"]);
const BODY_TOOLS = new Set(["luminol"]);

/** 아이템 사용 단일 서버 입구. 아이템 종류별 시스템으로 나눠 보낸다. */
/** 녹음테이프: 쓰는 즉시 같은 층에 가짜 비명이 울린다 (성별은 무작위) */
function useTape(player: PlayerState, slot: PlayerState["inventory"][number]): ActionResult {
  consume(player, slot);
  return result("녹음테이프를 재생했습니다. 가짜 비명이 울려 퍼집니다.", [], [
    { kind: "SCREAM", floor: player.floor as FloorId, female: Math.random() < 0.5, x: player.x, y: player.y },
  ]);
}

export function dispatchItemUse(args: {
  ctx: RoomContext;
  player: PlayerState;
  slotUid: string;
  targetType: unknown;
  targetId: unknown;
  now: number;
}): ActionResult {
  const { ctx, player, slotUid, targetType, targetId, now } = args;
  const slot = player.inventory.find((item) => item.uid === slotUid);
  if (!slot || !isItemId(slot.itemId)) return result("아이템을 찾을 수 없습니다.");
  if (!player.isAlive) return result("사망 상태에서는 사용할 수 없습니다.");
  const phase = ctx.state.phase;
  if (phase !== "PLAYING" && phase !== "DEDUCTION") return result("게임 중에만 사용할 수 있습니다.");
  const def = ITEMS[slot.itemId];

  if (def.id === "raincoat" || def.id === "bloody_raincoat") return result(toggleRaincoat(player, slotUid));
  if (def.id === "silencer" || def.id === "laser_sight") return result(`${def.name}: ${def.desc}`);
  if (def.category === "EVIDENCE") return result(`${def.name}: ${def.desc}`);
  if (def.category === "MURDER_WEAPON") {
    const kind = targetType === "npc" || targetType === "player" ? targetType : "none";
    const res = useMurderWeapon({
      ctx,
      actor: player,
      slotUid,
      targetType: kind,
      targetId: typeof targetId === "string" ? targetId : "",
      now,
    });
    const until = ctx.killCooldown.get(player.sessionId) ?? 0;
    const out: ActionResult["out"] = [{ to: player.sessionId, type: "killCooldown", payload: { until } }];
    if (res.stealthOffer) out.push({ to: player.sessionId, type: "stealth", payload: { offerUntil: res.stealthOffer, stealthUntil: 0 } });
    if (res.emptied) out.push(sfxOut(player.sessionId, "EMPTY"));
    if (res.out) out.push(...res.out);
    return { notice: res.notice, alerts: res.alerts, out };
  }
  if (def.id === "ice") return useIce(ctx, player, slot, now);
  if (def.id === "e_bracelet") return useBracelet(ctx, player, slot, targetType === "player" ? targetId : null, now);
  if (CORPSE_TOOLS.has(def.id)) return useOnCorpse(ctx, player, slot, targetType === "corpse" ? targetId : null, now);
  if (BODY_TOOLS.has(def.id)) return useOnBody(ctx, player, slot, targetType === "player" ? targetId : null, now);
  if (def.id === "frisk") return useFrisk(ctx, player, slot, targetType === "player" ? targetId : null, now);
  if (def.id === "camera") return useCamera(ctx, player, slot);
  if (def.id === "tape") return useTape(player, slot);
  if (def.id === "pepper_spray") return usePepper(ctx, player, slot, targetType === "player" ? targetId : null, now);
  if (def.id === "surveillance") return useSurveillance(ctx, player, slot, now);
  if (def.id === "flashlight") return useFlashlight(ctx, player, slot, now);
  return result(`${def.name}: ${def.desc}`);
}

/** E키 시체 확인: 피웅덩이 여부만 알려준다. (상세 단서는 추리 도구로) */
export function inspectCorpseBasic(ctx: RoomContext, player: PlayerState, corpseId: string): string | null {
  const corpse = ctx.state.corpses.get(corpseId);
  if (!corpse || corpse.floor !== player.floor) return null;
  if (Math.hypot(corpse.x - player.x, corpse.y - player.y) > INVESTIGATE_RADIUS) {
    return "시체에 72px 안으로 더 가까이 가야 조사할 수 있습니다.";
  }
  if (!hasLineOfSight(player.floor as FloorId, player.x, player.y, corpse.x, corpse.y, sightBlockers(ctx.state, player.floor))) {
    return "가로막혀 시체를 조사할 수 없습니다.";
  }
  const puddle = corpse.hasBloodPuddle ? "바닥에 피웅덩이가 퍼져 있습니다. (48px 이내 접촉 주의)" : "바닥에 혈흔이 보이지 않습니다.";
  // 처음 확인한 사람이 신고: 모두의 비상도에 위치가 표시된다
  const reported = player.isAlive && ctx.state.phase === "PLAYING" && pinCorpse(ctx, corpse, Date.now(), player);
  return `${corpse.name} 시체 확인: ${puddle} 자세한 단서는 돋보기·시체상태로 조사하세요.${reported ? " 시체를 신고해 모두에게 위치를 알렸습니다." : ""}`;
}
