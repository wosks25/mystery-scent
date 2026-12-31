import { FARM_SPOTS, LANDMARKS, STEALTH_OFFER_MS, type FloorId, type ItemId } from "@mystery/shared";
import { clueFor, killEntity } from "./CorpseSystem";
import { makeSlot } from "./ItemSystem";
import { DEDUCTION_MS, castVote } from "./PhaseSystem";
import { BOT_A, BOT_B, addNpc, hasItem, type Spot, type StepRule, type TutorialWorld } from "./TutorialSystem";

/** 단계별 상황과 완료 조건. 글은 shared/src/tutorial.ts 에 있고 id 로 짝을 맞춘다. */

const DRAWER = "f-1-101";
const VICTIM_1F = { floor: "FLOOR_1" as FloorId, x: 935, y: 250 };
const VICTIM_2F = { floor: "FLOOR_2" as FloorId, x: 520, y: 1200 };
const VICTIM_ROOF = { floor: "ROOFTOP" as FloorId, x: 1200, y: 900 };
const GUARD = { floor: "FLOOR_2" as FloorId, x: 400, y: 780 };

function mark(id: string, label: string): Spot {
  const found = LANDMARKS.find((item) => item.id === id)!;
  return { floor: found.floor, x: found.x, y: found.y, label };
}

function drawer(label: string): Spot {
  const spot = FARM_SPOTS.find((item) => item.id === DRAWER)!;
  return { floor: spot.floor, x: spot.x, y: spot.y, label };
}

function fillDrawer(w: TutorialWorld, item: ItemId): void {
  w.spotQueues.set(DRAWER, [item]);
  w.ctx.state.farmSpots.get(DRAWER)!.stock = 1;
}

const firstCorpse = (w: TutorialWorld) => [...w.ctx.state.corpses.values()][0];

function corpseSpot(w: TutorialWorld): Spot | null {
  const corpse = firstCorpse(w);
  return corpse ? { floor: corpse.floor as FloorId, x: corpse.x, y: corpse.y, label: "시체" } : null;
}

function npcSpot(w: TutorialWorld, id: string): Spot | null {
  const npc = w.ctx.state.npcs.get(id);
  return npc?.isAlive ? { floor: npc.floor as FloorId, x: npc.x, y: npc.y, label: npc.name } : null;
}

/** 범인(강태오)이 2층에서 식칼로 살해한 현장. 경비가 범인을 봤다. */
function stageMurder(w: TutorialWorld, now: number): void {
  const { ctx } = w;
  if (ctx.state.corpses.size > 0) return;
  const killer = ctx.state.players.get(BOT_A);
  const npc = addNpc(ctx, "tutorial-victim", "205호 작가", "FEMALE", VICTIM_2F);
  addNpc(ctx, "tutorial-guard", "순찰 경비", "MALE", GUARD, true);
  const corpse = killEntity(ctx.state, { kind: "npc", npc, name: npc.name }, "knife", true, now, killer);
  if (killer) killer.hasBlood = true;
  w.sound({ kind: "SCREAM", floor: VICTIM_2F.floor, female: true, x: corpse.x, y: corpse.y });
}

function seenByGuard(w: TutorialWorld, now: number): void {
  w.witnessLog.set("tutorial-guard", new Map([[BOT_A, now - 40_000]]));
}

function clearKillCooldown(w: TutorialWorld): void {
  w.ctx.killCooldown.delete(w.me.sessionId);
  w.send("killCooldown", { until: 0 });
}

function offerStealth(w: TutorialWorld, now: number): void {
  const id = w.me.sessionId;
  if ((w.ctx.stealthOffers.get(id) ?? 0) > now || (w.ctx.stealthUntil.get(id) ?? 0) > now) return;
  w.ctx.stealthOffers.set(id, now + STEALTH_OFFER_MS);
  w.send("stealth", { offerUntil: now + STEALTH_OFFER_MS, stealthUntil: 0 });
}

/** 연습 상대들의 표: 내가 맞히면 맞고, 내가 틀리면 틀리게 끝나도록 한다. */
function botsVote(w: TutorialWorld, now: number): void {
  const mine = w.ctx.votes.get(w.me.sessionId);
  if (!mine) return;
  for (const [bot, other] of [[BOT_A, BOT_B], [BOT_B, BOT_A]] as const) {
    const voter = w.ctx.state.players.get(bot);
    if (voter && w.ctx.state.phase === "DEDUCTION") castVote(w.ctx, voter, other, now);
  }
}

const said = (w: TutorialWorld, pattern: RegExp) => w.said.some((text) => pattern.test(text));

export const STEP_RULES: Record<string, StepRule> = {
  // ── 시민 ──
  move: {
    target: () => ({ floor: "FLOOR_1", x: 1480, y: 860, label: "여기로" }),
    done: (w) => w.me.floor === "FLOOR_1" && Math.hypot(w.me.x - 1480, w.me.y - 860) < 60,
  },
  farm: {
    enter: (w) => fillDrawer(w, "magnifier"),
    target: () => drawer("101호 서랍"),
    done: (w) => hasItem(w.me, "magnifier"),
  },
  travel: {
    enter: (w, now) => {
      stageMurder(w, now);
      seenByGuard(w, now);
    },
    target: () => ({ ...VICTIM_2F, label: "비명이 난 곳" }),
    done: (w) => w.me.floor === VICTIM_2F.floor,
  },
  corpse: {
    target: (w) => corpseSpot(w),
    done: (w) => Boolean(firstCorpse(w) && w.ctx.state.corpsePins.get(firstCorpse(w)!.id)?.reason === "report") || said(w, /시체 확인/),
  },
  magnifier: {
    need: "magnifier",
    target: (w) => corpseSpot(w),
    done: (w) => said(w, /^\[돋보기\]/),
  },
  witness: {
    enter: seenByGuard,
    keep: seenByGuard,
    target: (w) => npcSpot(w, "tutorial-guard"),
    done: (w) => said(w, /^순찰 경비: "최근에/),
  },
  breaker: {
    enter: (w) => { w.ctx.state.blackout = true; },
    target: () => mark("breaker", "차단기"),
    done: (w) => !w.ctx.state.blackout,
  },
  cctv: {
    enter: (w) => { w.ctx.state.blackout = false; },
    target: () => mark("cctv", "CCTV"),
    done: (w) => w.cctvWatchers.has(w.me.sessionId),
  },
  body: {
    target: () => ({ floor: "FLOOR_1", x: 1200, y: 700, label: "수상한 두 사람" }),
    done: (w) => said(w, /^\[몸상태\].*혈흔 있음/),
  },
  call: {
    enter: (w) => {
      const { ctx } = w;
      Object.assign(ctx.state, { phase: "PLAYING", phaseEndsAt: 0, winner: "", resultText: "", killerName: "", deductionUsed: false });
      ctx.votes.clear();
    },
    target: () => mark("deduction", "추리대"),
    done: (w) => w.ctx.state.phase === "DEDUCTION",
  },
  vote: {
    enter: (w, now) => {
      if (w.ctx.state.phase === "DEDUCTION") return;
      Object.assign(w.ctx.state, { phase: "DEDUCTION", phaseEndsAt: now + DEDUCTION_MS, deductionUsed: true });
    },
    keep: botsVote,
    done: (w) => w.ctx.state.winner === "CITIZEN",
    failed: (w) => (w.ctx.state.winner === "KILLER" ? "그 사람은 살인마가 아니에요. 실제 게임이면 여기서 살인마가 이깁니다. 다시 해 보세요!" : null),
  },

  // ── 살인마 ──
  weapon: {
    enter: (w) => fillDrawer(w, "knife"),
    target: () => drawer("101호 서랍"),
    done: (w) => hasItem(w.me, "knife"),
  },
  kill: {
    need: "knife",
    enter: (w) => {
      addNpc(w.ctx, "tutorial-victim", "102호 입주민", "FEMALE", VICTIM_1F);
      clearKillCooldown(w);
    },
    target: (w) => npcSpot(w, "tutorial-victim"),
    done: (w) => w.ctx.state.corpses.size > 0,
  },
  wipe: {
    need: "evidence_bag",
    enter: (w, now) => {
      const npc = w.ctx.state.npcs.get("tutorial-victim");
      if (npc?.isAlive) killEntity(w.ctx.state, { kind: "npc", npc, name: npc.name }, "knife", true, now, w.me);
    },
    target: (w) => corpseSpot(w),
    done: (w) => clueFor(firstCorpse(w)?.id ?? "")?.wiped === true,
  },
  wash: {
    enter: (w) => { w.me.hasBlood = true; },
    target: () => mark("sink-wc", "화장실 세면대"),
    done: (w) => !w.me.hasBlood,
  },
  steal: {
    enter: (w) => {
      const bag = w.ctx.state.players.get(BOT_A)!.inventory;
      bag.clear();
      bag.push(makeSlot("rope"));
      w.ctx.stealReadyAt.clear();
    },
    target: (w) => botSpot(w),
    done: (w) => hasItem(w.me, "rope"),
  },
  give: {
    need: "knife",
    enter: (w) => {
      w.ctx.state.players.get(BOT_A)!.inventory.clear();
      w.ctx.stealReadyAt.clear();
    },
    target: (w) => botSpot(w),
    done: (w) => w.ctx.state.players.get(BOT_A)!.inventory.length > 0,
  },
  radar: {
    enter: (w) => { addNpc(w.ctx, "tutorial-roof", "옥상 관리원", "MALE", VICTIM_ROOF); },
    done: (w) => w.radarWatchers.has(w.me.sessionId),
  },
  blackout: {
    enter: (w) => { w.ctx.fuseReadyAt.value = 0; },
    target: () => mark("fuse", "배전반"),
    done: (w) => w.ctx.state.blackout,
  },
  silent: {
    need: "rope",
    enter: clearKillCooldown,
    target: (w) => npcSpot(w, "tutorial-roof"),
    done: (w) => w.ctx.state.npcs.get("tutorial-roof")?.isAlive !== true,
  },
  stealth: {
    enter: offerStealth,
    keep: offerStealth,
    done: (w, now) => (w.ctx.stealthUntil.get(w.me.sessionId) ?? 0) > now,
  },
};

function botSpot(w: TutorialWorld): Spot {
  const bot = w.ctx.state.players.get(BOT_A)!;
  return { floor: bot.floor as FloorId, x: bot.x, y: bot.y, label: bot.characterName };
}
