import {
  FLOOR_LABEL,
  TUTORIAL_STEPS,
  ZONES,
  adjacentFloors,
  type FloorId,
  type ItemId,
  type JobId,
  type TutorialMessage,
  type TutorialRole,
} from "@mystery/shared";
import { NpcState, PlayerState } from "../schema/GameState";
import type { CctvWatchers } from "./CctvSystem";
import { makeSlot } from "./ItemSystem";
import type { WitnessLog } from "./NpcWitnessSystem";
import { warpPlayer } from "./PositionSystem";
import type { RoomContext, SoundAlert } from "./RoomContext";
import { STEP_RULES } from "./TutorialSteps";

/**
 * 직접 플레이하는 튜토리얼 진행.
 * 규칙은 하나도 따로 만들지 않는다: 줍기·살해·조사·투표는 모두 실제 게임의 시스템이 처리하고,
 * 여기서는 상황(사람·시체·물건)을 놓고, 그 행동이 실제로 일어났는지 보고 다음 단계로 넘긴다.
 */
export interface Spot {
  floor: FloorId;
  x: number;
  y: number;
  label: string;
}

/** 단계가 만지는 방의 부분들 */
export interface TutorialWorld {
  ctx: RoomContext;
  me: PlayerState;
  /** 이 단계에 들어온 뒤 내 행동에 서버가 답한 안내문 */
  said: string[];
  witnessLog: WitnessLog;
  spotQueues: Map<string, ItemId[]>;
  cctvWatchers: CctvWatchers;
  radarWatchers: Set<string>;
  send: (type: string, payload: unknown) => void;
  sound: (alert: SoundAlert) => void;
}

export interface StepRule {
  /** 상황 만들기. 앞 단계를 건너뛰었어도 이 단계를 할 수 있게 모자란 것을 채운다. */
  enter?: (w: TutorialWorld, now: number) => void;
  /** 이 단계에 꼭 필요한 물건 (버리면 다시 준다) */
  need?: ItemId;
  /** 매 틱 유지할 것 */
  keep?: (w: TutorialWorld, now: number) => void;
  target?: (w: TutorialWorld) => Spot | null;
  done: (w: TutorialWorld, now: number) => boolean;
  /** 틀렸으면 안내문을 돌려준다. 바로 앞 단계부터 다시 한다. */
  failed?: (w: TutorialWorld) => string | null;
}

export interface TutorialRun {
  role: TutorialRole;
  index: number;
  hint: string;
  done: boolean;
  /** 마지막으로 보낸 안내 (바뀌었을 때만 다시 보낸다) */
  sent: string;
}

/** 살인마 쪽 연습 상대 · 시민 쪽 범인과 무고한 사람 */
export const BOT_A = "tutorial-a";
export const BOT_B = "tutorial-b";
const START: Spot = { floor: "FLOOR_1", x: 1200, y: 1000, label: "" };

function dress(p: PlayerState, look: { name: string; gender: "MALE" | "FEMALE"; age: number; job: JobId }): void {
  p.characterName = look.name;
  p.gender = look.gender;
  p.age = look.age;
  p.ageBand = look.age <= 26 ? 0 : look.age <= 36 ? 1 : look.age <= 46 ? 2 : 3;
  p.job = look.job;
  p.profileReady = true;
}

function addBot(ctx: RoomContext, id: string, nickname: string, color: string, x: number, y: number): PlayerState {
  const bot = new PlayerState();
  bot.sessionId = id;
  bot.nickname = nickname;
  bot.floor = "FLOOR_1";
  bot.x = x;
  bot.y = y;
  bot.color = color;
  bot.isAlive = true;
  ctx.state.players.set(id, bot);
  ctx.killers.set(id, false);
  return bot;
}

export function addNpc(ctx: RoomContext, id: string, name: string, gender: "MALE" | "FEMALE", spot: Omit<Spot, "label">, patrol = false): NpcState {
  const npc = new NpcState();
  Object.assign(npc, { id, name, gender, floor: spot.floor, x: spot.x, y: spot.y, patrol, isAlive: true });
  ctx.state.npcs.set(id, npc);
  return npc;
}

/** 초기화된 월드를 연습용으로 바꾼다: NPC·파밍은 비우고 연습 상대 둘을 추리대 옆에 세운다. */
export function beginTutorial(w: TutorialWorld, role: TutorialRole, now: number): TutorialRun {
  const { ctx, me } = w;
  const { state } = ctx;
  state.npcs.clear();
  for (const spot of state.farmSpots.values()) {
    spot.stock = 0;
    w.spotQueues.set(spot.id, []);
  }
  dress(me, role === "citizen"
    ? { name: "한도현", gender: "MALE", age: 32, job: "DETECTIVE" }
    : { name: "한도현", gender: "MALE", age: 32, job: "OFFICE_WORKER" });
  me.inventory.clear();
  warpPlayer(me, START.floor, START.x, START.y);
  dress(addBot(ctx, BOT_A, "연습상대1", "#a78bfa", 1090, 700), { name: "강태오", gender: "MALE", age: 41, job: "OFFICE_WORKER" });
  dress(addBot(ctx, BOT_B, "연습상대2", "#f472b6", 1310, 700), { name: "이서연", gender: "FEMALE", age: 24, job: "STUDENT" });
  ctx.killers.set(me.sessionId, role === "killer");
  if (role === "citizen") ctx.killers.set(BOT_A, true);
  state.phase = "PLAYING";
  // 0 이면 5분 제한이 없다. startPlayers 를 0 으로 두면 1:1 판정도 없다.
  state.phaseEndsAt = 0;
  ctx.startPlayers = 0;
  w.send("identity", { isKiller: role === "killer" });
  const run: TutorialRun = { role, index: 0, hint: "", done: false, sent: "" };
  enter(run, w, now);
  return run;
}

export function currentStep(run: TutorialRun): string {
  return TUTORIAL_STEPS[run.role][run.index]!.id;
}

function rule(run: TutorialRun): StepRule {
  return STEP_RULES[currentStep(run)]!;
}

function enter(run: TutorialRun, w: TutorialWorld, now: number): void {
  w.said.length = 0;
  rule(run).enter?.(w, now);
  giveNeeded(run, w);
}

function giveNeeded(run: TutorialRun, w: TutorialWorld): void {
  const { need } = rule(run);
  if (need && !hasItem(w.me, need)) w.me.inventory.push(makeSlot(need));
}

/** 다음 단계로. 마지막이면 끝낸다. */
export function advanceTutorial(run: TutorialRun, w: TutorialWorld, now: number): void {
  if (run.done) return;
  run.hint = "";
  if (run.index + 1 >= TUTORIAL_STEPS[run.role].length) {
    run.done = true;
    w.ctx.state.phase = "RESULT";
    w.ctx.state.blackout = false;
    return;
  }
  run.index += 1;
  enter(run, w, now);
}

/** 매 틱: 행동이 실제로 일어났으면 넘기고, 안내가 바뀌었으면 보낸다. */
export function stepTutorial(run: TutorialRun, w: TutorialWorld, now: number): void {
  if (!run.done) {
    const current = rule(run);
    const fail = current.failed?.(w) ?? null;
    if (fail !== null) {
      run.index -= 1;
      run.hint = fail;
      enter(run, w, now);
    } else if (current.done(w, now)) {
      advanceTutorial(run, w, now);
    } else {
      giveNeeded(run, w);
      current.keep?.(w, now);
    }
  }
  const message = guideMessage(run, w);
  const key = JSON.stringify(message);
  if (key === run.sent) return;
  run.sent = key;
  w.send("tutorial", message);
}

export function guideMessage(run: TutorialRun, w: TutorialWorld): TutorialMessage {
  const target = run.done ? null : rule(run).target?.(w) ?? null;
  return { role: run.role, index: run.index, hint: run.hint, done: run.done, target: target && wayTo(w.me, target) };
}

export function hasItem(p: PlayerState, itemId: ItemId): boolean {
  return p.inventory.some((slot) => slot.itemId === itemId);
}

/** 목표가 다른 층이면 그쪽으로 가는 가장 가까운 계단·엘리베이터(야외면 출입문)를 가리킨다. */
export function wayTo(me: { floor: string; x: number; y: number }, target: Spot): Spot {
  if (me.floor === target.floor) return target;
  const floor = me.floor as FloorId;
  const stairs = adjacentFloors(floor).includes(target.floor);
  const portals = ZONES[floor].portals.filter((p) => {
    if (floor === "OUTDOOR") return p.kind === "gate";
    return p.kind === "elevator" || (stairs && p.kind !== "gate");
  });
  const far = (p: { x: number; y: number }) => Math.hypot(p.x - me.x, p.y - me.y);
  const near = portals.sort((a, b) => far(a) - far(b))[0];
  return near ? { floor, x: near.x, y: near.y, label: `${FLOOR_LABEL[target.floor]} 가는 길` } : target;
}
