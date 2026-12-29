import {
  ALIBI_TIMER_MS,
  CLOSE_SHOT_RANGE,
  FLOOR_LABEL,
  ITEMS,
  KILL_COOLDOWN_MS,
  gunHitChance,
  STEALTH_OFFER_MS,
  hasLineOfSight,
  isItemId,
  type FloorId,
  type ItemId,
  type PlayerKillMode,
} from "@mystery/shared";
import type { GameState, PlayerState } from "../schema/GameState";
import { applyBloodExposure } from "./BloodSystem";
import { bombPlacementError, detonateRemoteBomb, hasRemoteBomb, plantDryIce, plantRemoteBomb, plantTimeBomb } from "./BombSystem";
import { killEntity, type KillTarget } from "./CorpseSystem";
import { sightBlockers } from "./DoorSystem";
import { makeSlot } from "./ItemSystem";
import { canSnipe, evaluatePlayerKill, hasItem, meleeImmunity } from "./KillRuleSystem";
import { cameraCapture } from "./CameraSystem";
import type { Outbound, RoomContext, SoundAlert } from "./RoomContext";

export interface PendingPoison {
  targetType: "npc" | "player";
  targetId: string;
  weaponId: ItemId;
  killerId: string;
  killAt: number;
}

export type { SoundAlert } from "./RoomContext";

export interface WeaponActionResult {
  notice: string;
  alerts: SoundAlert[];
  /** 은신 선택 기회가 생기면 마감 시각 */
  stealthOffer?: number;
  /** 총을 다 써서 비었을 때 (빈 총 '틱' 소리) */
  emptied?: boolean;
  /** 감시카메라 등 특정 플레이어에게만 가는 메시지 */
  out?: Outbound[];
}

const fail = (notice: string): WeaponActionResult => ({ notice, alerts: [] });

/**
 * 살해도구 사용의 단일 서버 입구.
 * 최상단에서 phase 와 isKiller === true, 살인 쿨타임을 강제한다.
 */
export function useMurderWeapon(args: {
  ctx: RoomContext;
  actor: PlayerState;
  slotUid: string;
  targetType: "npc" | "player" | "none";
  targetId: string;
  now: number;
  rng?: () => number;
}): WeaponActionResult {
  const { ctx, actor, slotUid, targetType, targetId, now } = args;
  const rng = args.rng ?? Math.random;
  const state = ctx.state;
  if (state.phase === "DEDUCTION") return fail("추리 중에는 살해할 수 없습니다.");
  if (state.phase !== "PLAYING") return fail("게임 진행 중에만 사용할 수 있습니다.");
  if (!actor.isAlive) return fail("사망 상태에서는 사용할 수 없습니다.");
  if (ctx.killers.get(actor.sessionId) !== true) return fail("시민은 살해도구를 사용할 수 없습니다.");
  const readyAt = ctx.killCooldown.get(actor.sessionId) ?? 0;
  if (now < readyAt) return fail(`살인 쿨타임: ${Math.ceil((readyAt - now) / 1000)}초 남았습니다.`);
  const startCooldown = (ms = KILL_COOLDOWN_MS) => ctx.killCooldown.set(actor.sessionId, now + ms);

  const slotIndex = actor.inventory.findIndex((item) => item.uid === slotUid);
  const slot = actor.inventory[slotIndex];
  if (!slot || !isItemId(slot.itemId)) return fail("가방에 해당 도구가 없습니다.");
  const def = ITEMS[slot.itemId];
  if (def.category !== "MURDER_WEAPON") return fail("살해도구가 아닙니다.");

  const timed = def.id === "time_bomb" || def.id === "gas_blast" || def.id === "grenade";
  const placing = timed || def.id === "dry_ice" || (def.id === "remote_bomb" && !hasRemoteBomb(ctx.bombs, actor.sessionId));
  const placeError = placing ? bombPlacementError(actor) : null;
  if (placeError) return fail(placeError);
  if (timed) {
    consumeSlot(actor, slotIndex);
    const delay = def.delaySec ?? 20;
    const bomb = plantTimeBomb(state, ctx.bombs, actor, now + delay * 1000);
    startCooldown();
    return { notice: `${def.name}을(를) 설치했습니다. ${delay}초 후 방 안이 폭발합니다. (${FLOOR_LABEL[bomb.floor as FloorId]})`, alerts: [], out: cameraCapture(ctx, actor, `${def.name}을(를) 설치`, now) };
  }
  if (def.id === "dry_ice") {
    consumeSlot(actor, slotIndex);
    plantDryIce(ctx.bombs, actor, now + (def.delaySec ?? 10) * 1000);
    startCooldown();
    return fail("드라이아이스를 놓았습니다. 10초 뒤 이 방 안의 사람이 질식합니다. 빨리 나가세요.");
  }
  if (def.id === "remote_bomb") {
    if (!hasRemoteBomb(ctx.bombs, actor.sessionId)) {
      plantRemoteBomb(ctx.bombs, actor);
      return fail("원격폭탄을 설치했습니다. 다시 사용하면 기폭합니다.");
    }
    consumeSlot(actor, slotIndex);
    const boom = detonateRemoteBomb(state, ctx.bombs, actor.sessionId);
    startCooldown();
    if (!boom) return fail("설치된 원격폭탄이 없습니다.");
    return { notice: `원격폭탄을 기폭했습니다. 피해 ${boom.hits}명.`, alerts: [{ kind: "EXPLOSION", floor: boom.floor, x: boom.x, y: boom.y }] };
  }

  const target = resolveTarget(state, actor, targetType, targetId, def.range ?? 82);
  if (!target.ok) return fail(target.reason);
  if (target.kind === "player") {
    const rule = evaluatePlayerKill(state.playerKillMode as PlayerKillMode);
    if (!rule.ok) return fail(rule.reason);
    // 군인은 폭탄(방 단위 폭발)을 빼고 어떤 살해에도 죽지 않는다
    if (target.player.job === "SOLDIER") return fail("군인은 칼·총·독으로 살해할 수 없습니다. 폭탄으로만 죽습니다.");
    if (def.family === "BLADE" || def.family === "STRANGLE") {
      const guard = meleeImmunity(actor, target.player);
      if (!guard.ok) return fail(guard.reason);
    }
  }
  const poisonKey = target.kind === "player" ? `player:${target.player.sessionId}` : `npc:${target.npc.id}`;
  if (ctx.poisons.has(poisonKey)) return fail("이미 독이 주입된 대상입니다.");

  // 저격: 석궁·기관총·소총으로 180px 보다 먼 대상을 쏘면 확률 판정
  let sniping = false;
  const tx = target.kind === "player" ? target.player.x : target.npc.x;
  const ty = target.kind === "player" ? target.player.y : target.npc.y;
  const distance = Math.hypot(tx - actor.x, ty - actor.y);
  if (def.snipe) {
    if (distance > CLOSE_SHOT_RANGE) {
      const allowed = canSnipe(actor, def);
      if (!allowed.ok) return fail(allowed.reason);
      sniping = true;
    }
  }
  const silenced = def.family === "FIREARM" && hasItem(actor, "silencer");
  const depleted = consumeSlot(actor, slotIndex);

  // 총기(석궁 포함): 직업·성별 기본 명중률에 거리 보정. 빗나가도 총성은 모두에게 들린다.
  if (def.family === "FIREARM") {
    const hit = gunHitChance(distance, actor.job, actor.gender === "FEMALE", sniping);
    if (rng() >= hit) {
      startCooldown(sniping ? ALIBI_TIMER_MS : undefined);
      const alerts: SoundAlert[] = def.sound === "SILENT" || silenced || !def.sound ? [] : [{ kind: def.sound as SoundAlert["kind"], floor: actor.floor as FloorId, x: actor.x, y: actor.y }];
      const pct = Math.round(hit * 100);
      const tail = sniping ? " 살인으로 인정되지 않고 120초 알리바이 타이머가 시작됩니다." : "";
      return { notice: `빗나갔습니다! (명중률 ${pct}%)${tail}`, alerts, emptied: depleted };
    }
  }
  if (def.family === "POISON") {
    const delaySec = def.delaySec ?? 25;
    // 원작처럼: 독 쿨타임은 넣는 순간이 아니라 대상이 죽는 순간부터 센다
    startCooldown(delaySec * 1000 + KILL_COOLDOWN_MS);
    ctx.poisons.set(poisonKey, {
      targetType: target.kind,
      targetId: target.kind === "player" ? target.player.sessionId : target.npc.id,
      weaponId: def.id,
      killerId: actor.sessionId,
      killAt: now + delaySec * 1000,
    });
    if (depleted) actor.inventory.push(makeSlot("empty_vial"));
    const vial = depleted ? " 독을 다 써서 가방에 약병이 남았습니다." : "";
    return {
      notice: `${target.name}에게 ${def.name}을(를) 주입했습니다. ${delaySec}초 뒤 발현됩니다.${vial}`,
      alerts: [],
      out: cameraCapture(ctx, actor, `${target.name}에게 독을 주입`, now),
    };
  }

  startCooldown();
  const corpse = killEntity(state, target, def.id, Boolean(def.causesBleeding), now, actor);
  let extra = sniping ? " 저격 성공." : "";
  // 증거 부산물: 총기를 다 쓰면 시체 옆에 버려짐 / 둔기·교살은 단추
  if (def.family === "FIREARM" && depleted) {
    corpse.droppedWeapon = def.id;
    extra += ` ${def.name}을(를) 다 써서 시체 옆에 버렸습니다.`;
  }
  // 단추는 둔기·맨손·밧줄류 교살에서만 떨어진다 (피가 나는 낚싯줄·와이어는 제외)
  if (def.blunt || (def.family === "STRANGLE" && !def.causesBleeding)) {
    actor.inventory.push(makeSlot("button"));
    extra += " 몸싸움 중 단추가 떨어져 가방에 들어갔습니다.";
  }
  if (def.family === "BLADE" && def.causesBleeding) {
    const blood = applyBloodExposure(actor, ctx.hadBloodEver, ctx.bloodGrace, now);
    extra += blood.convertedRaincoat ? " 비옷이 혈흔을 막고 피묻은 비옷으로 바뀌었습니다." : " 옷에 혈흔이 묻었습니다.";
  }

  const alerts: SoundAlert[] = [];
  let sound = def.sound ?? "SILENT";
  if (silenced && sound !== "SILENT") {
    sound = "SILENT";
    extra += " 소음기로 총성을 막았습니다.";
  }
  if (sound !== "SILENT") alerts.push({ kind: sound, floor: actor.floor as FloorId, female: corpse.gender === "FEMALE", x: corpse.x, y: corpse.y });

  // 살인 후 선택 은신: 둔기·교살·총기(석궁 포함)
  let stealthOffer: number | undefined;
  if (def.blunt || def.family === "STRANGLE" || def.family === "FIREARM") {
    stealthOffer = now + STEALTH_OFFER_MS;
    ctx.stealthOffers.set(actor.sessionId, stealthOffer);
  }
  return {
    notice: `${target.name}을(를) ${def.name}(으)로 살해했습니다.${extra}`,
    alerts,
    stealthOffer,
    emptied: def.family === "FIREARM" && depleted,
    out: cameraCapture(ctx, actor, `${target.name}을(를) ${def.name}(으)로 살해`, now),
  };
}

/** 사용 횟수를 1 줄이고, 다 쓰면 가방에서 빼고 true */
function consumeSlot(actor: PlayerState, slotIndex: number): boolean {
  const slot = actor.inventory[slotIndex];
  if (!slot || slot.usesLeft < 0) return false;
  slot.usesLeft -= 1;
  if (slot.usesLeft > 0) return false;
  actor.inventory.splice(slotIndex, 1);
  return true;
}

type ResolvedTarget = (KillTarget & { ok: true }) | { ok: false; reason: string };

function resolveTarget(
  state: GameState,
  actor: PlayerState,
  targetType: "npc" | "player" | "none",
  targetId: string,
  range: number,
): ResolvedTarget {
  const blockers = sightBlockers(state, actor.floor);
  if (targetType === "npc") {
    const npc = state.npcs.get(targetId);
    if (!npc || !npc.isAlive || npc.floor !== actor.floor) return { ok: false, reason: "같은 층에 살아 있는 대상이 없습니다." };
    if (Math.hypot(npc.x - actor.x, npc.y - actor.y) > range) return { ok: false, reason: "사거리 밖입니다." };
    if (!hasLineOfSight(actor.floor as FloorId, actor.x, actor.y, npc.x, npc.y, blockers)) return { ok: false, reason: "벽에 가로막혀 있습니다." };
    return { ok: true, kind: "npc", npc, name: npc.name };
  }
  if (targetType === "player") {
    const player = state.players.get(targetId);
    if (!player || !player.isAlive || player.sessionId === actor.sessionId || player.floor !== actor.floor) {
      return { ok: false, reason: "같은 층에 살아 있는 대상이 없습니다." };
    }
    if (Math.hypot(player.x - actor.x, player.y - actor.y) > range) return { ok: false, reason: "사거리 밖입니다." };
    if (!hasLineOfSight(actor.floor as FloorId, actor.x, actor.y, player.x, player.y, blockers)) return { ok: false, reason: "벽에 가로막혀 있습니다." };
    return { ok: true, kind: "player", player, name: player.characterName || player.nickname };
  }
  return { ok: false, reason: "먼저 사거리 안의 대상을 선택하세요." };
}
