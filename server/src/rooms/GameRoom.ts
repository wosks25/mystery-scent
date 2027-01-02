import {
  ITEMS,
  MIN_PLAYERS,
  bagLimit,
  MAPS,
  NPCS,
  isMapId,
  MAX_PLAYERS,
  drawSpawns,
  isPlayerKillMode,
  killModeLabel,
  lobbySpot,
  sanitizeNickname,
  SPRINT_SPEED_MULT,
  type ChatMessage,
  type FloorId,
  type ItemId,
  type PlayerKillMode,
} from "@mystery/shared";
import { StateView } from "@colyseus/schema";
import { Room, type Client } from "colyseus";
import { GameState, NpcState, PlayerState } from "../schema/GameState";
import { dispatchItemUse, inspectCorpseBasic } from "../systems/ActionSystem";
import { stepBloodPuddles } from "../systems/BloodSystem";
import { createBombLedger, disarmDroppedRemotes, forgetBombOwner, myBombView } from "../systems/BombSystem";
import { WHISPER_RANGE, canReceive, channelFor, parseChatText } from "../systems/ChatSystem";
import { forgetClues } from "../systems/CorpseSystem";
import { initDoors, moveBlockers, openDoorsNear, sightBlockers, stepAutoDoors } from "../systems/DoorSystem";
import { useBreaker, useFuse, useSink, useWasher } from "../systems/FacilitySystem";
import { stepBracelets, stepDrying } from "../systems/BodyStateSystem";
import { freeColor, freeLobbySpot } from "../systems/LobbySystem";
import { stepRadar } from "../systems/RadarSystem";
import { busyWatching, clearCameras, forgetCameras, stepCameraViews, takeCamera, watchCamera } from "../systems/CameraSystem";
import { startCctv, stepCctv, type CctvWatchers } from "../systems/CctvSystem";
import { createFootprintLog, footprintsToSend, stepFootprints, type FootprintLog } from "../systems/FootprintSystem";
import { isFrozen, stepPepper } from "../systems/PepperSystem";
import { newClusterState, stepClusters } from "../systems/ClusterSystem";
import { forgetStamina, markMoved, newStaminaState, resetStamina, runBoost, setRunWanted, stepStamina } from "../systems/StaminaSystem";
import { reportCorpse, stepCorpsePins } from "../systems/CorpsePinSystem";
import { syncBombRooms } from "../systems/BombSystem";
import { isSprinting, stepSprint, useJobSkill, type JobSkillState } from "../systems/JobSkillSystem";
import { stepWitness, talkToNpc, type WitnessLog } from "../systems/NpcWitnessSystem";
import { passiveBodyCheck } from "../systems/InvestigationSystem";
import { forfeitBlock, giveItem, stealItem, toggleStealth } from "../systems/KillerSkillSystem";
import { replyCoop } from "../systems/FriskSystem";
import { beginFarm, dropToTrash, grantStartingItems, initWorldItems, killerMeleeWeapon, makeSlot, stepFarming, takeFromTrash, type FarmJob } from "../systems/ItemSystem";
import { applyClientPosition, warpPlayer, type MoveBudget } from "../systems/PositionSystem";
import { registerSelf, updateViews } from "../systems/VisionSystem";
import { NO_KILL_LIMIT_MS, callDeduction, castVote, checkWin, finish, killWinDeathsFor } from "../systems/PhaseSystem";
import { pickKillerIndex, assignProfiles } from "../systems/ProfileSystem";
import type { ActionResult, RoomContext } from "../systems/RoomContext";
import { playersNearElevator, stepSimulation } from "../systems/SimulationSystem";
import { applyClientTravel, elevatorLanding, type Ride } from "../systems/TravelSystem";
import { formatAlert, stepHazards } from "../systems/HazardSystem";
import { stepIce } from "../systems/IceFuseSystem";
import type { SoundAlert } from "../systems/WeaponSystem";
import { RateLimiter } from "../systems/RateLimitSystem";
import { KICK_CODE, Mailbox, RECONNECT_GRACE_SEC, deservesGrace, privateSnapshot } from "../systems/ReconnectSystem";
import { releaseCode, reserveCode } from "./roomCodes";

export { RECONNECT_GRACE_SEC };

/** 프로필·도구 지급 뒤 살인마를 통보하기까지의 지연 */
const KILLER_REVEAL_DELAY_MS = 3000;
/** 시야(StateView) 갱신 주기: 틱 50ms(초당 20회) x 2 = 100ms */
const VIEW_EVERY_TICKS = 2;

export interface JoinOptions {
  code?: string;
  nickname?: string;
}

type Msg = Record<string, unknown> | undefined;

export class GameRoom extends Room<{ state: GameState }> {
  private viewTick = 0;
  /** 자동문: 문마다 마지막으로 사람이 가까이 있었던 시각 */
  private readonly doorNearAt = new Map<string, number>();
  maxClients = MAX_PLAYERS;

  private hostId: string | null = null;
  /** 접속 중이면 소켓, 끊겨서 기다리는 중이면 우편함 */
  protected readonly sockets = new Map<string, { send: (type: string, payload?: unknown) => void }>();
  /** 끊긴 사람 → 유예를 바로 끝내는 함수 */
  private readonly dropped = new Map<string, () => void>();
  /** 한 번이라도 끊겼던 사람의 재접속 표 */
  private readonly seatTokens = new Map<string, string>();
  private readonly limiter = new RateLimiter();
  reconnectGraceSec = RECONNECT_GRACE_SEC;
  /** 악의적 폭주를 끊는 한도. 평소 도배는 RateLimitSystem 이 메시지만 버린다. */
  maxMessagesPerSecond = 400;
  /** 플레이어별 이동 예산 (클라이언트 위치 검증용) */
  private readonly moveBudgets = new Map<string, MoveBudget>();
  private readonly rides = new Map<string, Ride>();
  private readonly patrolIndex = new Map<string, number>();
  protected readonly spotQueues = new Map<string, ItemId[]>();
  private readonly farmJobs = new Map<string, FarmJob>();
  /** 클라이언트별 서버 권위 시야 */
  private readonly views = new Map<string, StateView>();
  protected ctx!: RoomContext;
  private killerTimer?: { clear: () => void };
  private clusters = newClusterState();
  private stamina = newStaminaState();
  /** 이번 판 살인마 (살인마 통보 3초 전에도 알고 있도록 배정 때 기록) */
  private assignedKiller = "";
  /** 최근 3판의 살인마 (재선정 확률 1%) */
  private recentKillers: Array<{ sessionId: string; nickname: string }> = [];
  protected radarWatchers = new Set<string>();
  private radarAt = { value: 0 };
  protected witnessLog: WitnessLog = new Map();
  private witnessAt = { value: 0 };
  protected cctvWatchers: CctvWatchers = new Map();
  private cctvAt = { value: 0 };
  private footprints: FootprintLog = createFootprintLog();
  /** 직업 Q 능력 쿨타임·1회 사용 기록 (판마다 초기화) */
  private jobSkill: JobSkillState = { readyAt: new Map(), newsUsed: new Set() };
  /** 방장이 내보낸 닉네임 (이 방에 다시 못 들어옴) */
  private kicked = new Set<string>();
  /** 이번 판에 살인마 포기를 이미 썼는지 (판당 1번) */
  protected forfeitUsed = false;

  onCreate(options: JoinOptions) {
    const code = String(options.code ?? "").trim().toUpperCase();
    if (!reserveCode(code)) throw new Error("방 코드가 올바르지 않거나 이미 사용 중입니다.");

    const state = new GameState();
    state.roomCode = code;
    state.phase = "LOBBY";
    state.playerKillMode = "FORBIDDEN";
    this.state = state;
    this.ctx = {
      state,
      startPlayers: 0,
      killers: new Map(),
      hadBloodEver: new Set(),
      bloodGrace: new Map(),
      poisons: new Map(),
      bombs: createBombLedger(),
      laundryLog: [],
      coop: new Map(),
      votes: new Map(),
      fuseReadyAt: { value: 0 },
      announcements: [],
      killCooldown: new Map(),
      flashlightUntil: new Map(),
      stealthOffers: new Map(),
      stealthUntil: new Map(),
      stealReadyAt: new Map(),
      wetLeft: new Map(),
      surveillanceReadyAt: new Map(),
      frozenUntil: new Map(),
      sprintUntil: new Map(),
      bracelets: [],
      cameras: [],
      cameraViews: new Map(),
    };
    this.resetWorld();

    this.on("pos", (c, m: Msg) => this.handlePosition(c, m));
    this.on("setMap", (c, m: Msg) => this.handleSetMap(c, m?.mapId));
    this.on("setKillMode", (c, m: Msg) => this.handleSetKillMode(c, m?.mode));
    this.on("start", (c) => this.handleStart(c));
    this.on("chat", (c, m: Msg) => this.handleChat(c, m?.text, (m as { whisper?: unknown } | null)?.whisper === true));
    // 살인마 지도: 열면 NPC 실시간 위치를 받는다 (살인마인지는 stepRadar가 확인)
    this.on("radar", (c, m: Msg) => {
      if ((m as { on?: unknown } | null)?.on === true) this.radarWatchers.add(c.sessionId);
      else this.radarWatchers.delete(c.sessionId);
    });
    this.on("rename", (c, m: Msg) => this.handleRename(c, m?.nickname));
    this.on("debugSetAlive", (c, m: Msg) => this.handleDebugAlive(c, m?.alive));
    this.on("travel", (c, m: Msg) => this.handleTravel(c, m?.portalId, m?.destFloor));
    this.on("farm", (c, m: Msg) => this.handleFarm(c, m?.spotId));
    this.on("trashDrop", (c, m: Msg) => this.handleTrash(c, "drop", m?.binId, m?.slotUid));
    this.on("trashTake", (c, m: Msg) => this.handleTrash(c, "take", m?.binId, m?.slotUid));
    this.on("useItem", (c, m: Msg) => this.withPlayer(c, (p) => {
      if (typeof m?.slotUid !== "string") return null;
      const no = this.refuse("useItem", p, m);
      if (no) return no;
      const res = dispatchItemUse({ ctx: this.ctx, player: p, slotUid: m.slotUid, targetType: m.targetType, targetId: m.targetId, now: Date.now() });
      c.send("myBomb", myBombView(this.ctx.bombs, c.sessionId));
      return res;
    }));
    this.on("run", (c, m: Msg) => setRunWanted(this.stamina, c.sessionId, m?.on));
    this.on("reportCorpse", (c, m: Msg) => this.withPlayer(c, (p) => reportCorpse(this.ctx, p, m?.corpseId, Date.now())));
    this.on("inspectCorpse", (c, m: Msg) => this.withPlayer(c, (p) => (typeof m?.corpseId === "string" ? inspectCorpseBasic(this.ctx, p, m.corpseId) : null)));
    this.on("wash", (c) => this.withPlayer(c, (p) => useWasher(this.ctx, p, Date.now())));
    this.on("fuse", (c) => this.withPlayer(c, (p) => useFuse(this.ctx, p, Date.now())));
    this.on("breaker", (c) => this.withPlayer(c, (p) => useBreaker(this.ctx, p)));
    this.on("sink", (c) => this.withPlayer(c, (p) => useSink(this.ctx, p)));
    this.on("give", (c, m: Msg) => this.withPlayer(c, (p) => giveItem(this.ctx, p, m?.targetId, m?.slotUid, Date.now())));
    // 감시카메라: 회수 / { cameraId } 로 보기, { cameraId: null } 로 끄기
    this.on("takeCamera", (c, m: Msg) => this.withPlayer(c, (p) => takeCamera(this.ctx, p, m?.cameraId)));
    this.on("cameraView", (c, m: Msg) => this.withPlayer(c, (p) => watchCamera(this.ctx, p, m?.cameraId ?? null, this.rides.has(c.sessionId), Date.now())));
    // CCTV: { floor } 으로 보기 시작·층 바꾸기, { off: true } 로 끄기
    this.on("cctv", (c, m: Msg) => {
      const msg = m as { floor?: unknown; off?: unknown } | null;
      if (msg?.off === true) {
        this.cctvWatchers.delete(c.sessionId);
        return;
      }
      this.withPlayer(c, (p) => {
        const error = startCctv(this.ctx, this.cctvWatchers, p, msg?.floor);
        if (error) c.send("cctvStop", { reason: error });
        return error;
      });
    });
    // 방장: 로비에서 사람 내보내기. 같은 닉네임은 이 방에 다시 못 들어온다.
    this.on("kick", (c, m: Msg) => {
      const host = this.state.players.get(c.sessionId);
      const targetId = (m as { sessionId?: unknown } | null)?.sessionId;
      if (!host?.isHost || this.state.phase !== "LOBBY" || typeof targetId !== "string" || targetId === c.sessionId) return;
      const target = this.state.players.get(targetId);
      if (!target) return;
      this.kicked.add(target.nickname);
      this.sockets.get(targetId)?.send("notice", { text: "방장이 방에서 내보냈습니다." });
      this.sendSystem(`${target.nickname}님이 방에서 나갔습니다 (방장이 내보냄).`);
      const giveUp = this.dropped.get(targetId);
      if (giveUp) giveUp();
      else this.clients.getById(targetId)?.leave(KICK_CODE);
    });
    this.on("forfeitKiller", (c) => this.withPlayer(c, (p) => this.forfeitKiller(p)));
    this.on("jobSkill", (c) => this.withPlayer(c, (p) => useJobSkill(this.ctx, this.jobSkill, p, Date.now())));
    this.on("talkNpc", (c, m: Msg) => this.withPlayer(c, (p) => talkToNpc(this.ctx, this.witnessLog, p, m?.npcId, Date.now())));
    this.on("bodyCheck", (c, m: Msg) => this.withPlayer(c, (p) => passiveBodyCheck(this.ctx, p, m?.targetId, Date.now())));
    this.on("steal", (c, m: Msg) => this.withPlayer(c, (p) => stealItem(this.ctx, p, m?.targetId, Date.now())));
    this.on("stealth", (c) => this.withPlayer(c, (p) => toggleStealth(this.ctx, p, Date.now())));
    this.on("setDeductionMin", (c, m: Msg) => this.handleSetDeductionMin(c, m?.value));
    this.on("setSoundDirection", (c, m: Msg) => this.handleSetSoundDirection(c, m?.value));
    this.on("coopReply", (c, m: Msg) => this.withPlayer(c, (p) => replyCoop(this.ctx, p, m?.accept, Date.now())));
    this.on("callDeduction", (c) => this.withPlayer(c, (p) => this.refuse("callDeduction", p, undefined) ?? callDeduction(this.ctx, p, Date.now())));
    this.on("vote", (c, m: Msg) => this.withPlayer(c, (p) => castVote(this.ctx, p, m?.targetId, Date.now())));

    // 기기 시계가 틀려도 남은 시간이 맞게 보이도록 서버 시각을 알려 준다
    this.on("clock", (c, m: Msg) => c.send("clock", { sentAt: Number(m?.sentAt), serverAt: Date.now() }));

    // 두 번째 인자는 초당 틱 수(20 = 50ms 간격), tick.dt 는 초 단위
    this.setFixedTimestep((tick) => this.tick(tick.dt, Date.now()), 20);
  }

  /** 메시지 받기: 도배를 거른 뒤 처리한다 */
  protected on(type: string, handler: (client: Client, message: any) => void) {
    this.onMessage(type, (client: Client, message: unknown) => {
      const now = Date.now();
      if (this.limiter.allow(client.sessionId, type, now)) {
        if (busyWatching(this.ctx, client.sessionId, type)) {
          client.send("notice", { text: "감시카메라를 보는 중입니다. Z 나 [돌아가기]로 끈 뒤에 하세요." });
          return;
        }
        handler(client, message);
        return;
      }
      if (type === "pos" || type === "clock" || !this.limiter.shouldWarn(client.sessionId, now)) return;
      client.send("notice", { text: "너무 빨리 보내고 있습니다. 잠시 뒤에 다시 해 주세요." });
    });
  }

  onJoin(client: Client, options: JoinOptions) {
    if (this.state.phase !== "LOBBY") throw new Error("이미 시작된 방입니다.");
    if (this.kicked.has(sanitizeNickname(options.nickname))) throw new Error("방장이 내보낸 이름으로는 이 방에 다시 들어올 수 없습니다.");
    const spot = freeLobbySpot(this.state.players.values(), this.mapId());
    const player = new PlayerState();
    player.sessionId = client.sessionId;
    player.nickname = sanitizeNickname(options.nickname);
    player.floor = spot.floor;
    player.x = spot.x;
    player.y = spot.y;
    player.color = freeColor(this.state.players.values());
    player.isAlive = true;
    player.isHost = this.hostId === null;
    if (player.isHost) this.hostId = client.sessionId;
    this.state.players.set(client.sessionId, player);
    this.sockets.set(client.sessionId, client);

    const view = new StateView();
    client.view = view;
    registerSelf(view, player);
    this.views.set(client.sessionId, view);
  }

  /** 연결이 끊김: 30초 동안 자리를 지킨다. 캐릭터는 그 자리에 서 있다. 시간이 지나면 onLeave 가 불린다. */
  onDrop(client: Client, code?: number) {
    const player = this.state.players.get(client.sessionId);
    if (!player || !deservesGrace(code)) return;
    // 돌아오는 도중(확인 응답 전)에 또 끊긴 사람: Colyseus 는 아직 입장 전으로 보고 유예를 거절하므로 입장한 것으로 표시한다
    if (this.seatTokens.has(client.sessionId)) (client as { _enqueuedMessages?: unknown })._enqueuedMessages = undefined;
    else this.seatTokens.set(client.sessionId, client.reconnectionToken);
    const seat = this.allowReconnection(client, this.reconnectGraceSec);
    seat.catch(() => undefined);
    this.dropped.set(client.sessionId, () => seat.reject(false));
    this.sockets.set(client.sessionId, new Mailbox());
    this.radarWatchers.delete(client.sessionId);
    this.cctvWatchers.delete(client.sessionId);
    this.ctx.cameraViews.delete(client.sessionId);
    player.connected = false;
  }

  onReconnect(client: Client) {
    const id = client.sessionId;
    const player = this.state.players.get(id);
    if (!player) return;
    const box = this.sockets.get(id);
    // 표를 바꾸지 않는다: 새 표를 받기 전에 또 끊기면 옛 표로 돌아와야 한다
    client.reconnectionToken = this.seatTokens.get(id) ?? client.reconnectionToken;
    this.dropped.delete(id);
    this.sockets.set(id, client);
    this.moveBudgets.delete(id);
    player.connected = true;
    // 끊긴 동안 화면에서 움직인 만큼 어긋나지 않게 서버 위치로 맞춘다
    player.warp += 1;
    for (const msg of privateSnapshot(this.ctx, id, Date.now())) client.send(msg.type, msg.payload);
    if (box instanceof Mailbox) box.flush(client);
  }

  onLeave(client: Client) {
    this.dropped.delete(client.sessionId);
    this.seatTokens.delete(client.sessionId);
    this.limiter.forget(client.sessionId);
    this.radarWatchers.delete(client.sessionId);
    this.cctvWatchers.delete(client.sessionId);
    const id = client.sessionId;
    // 살인마가 나가거나 30초 안에 재접속하지 못하면 그 자리에서 시민 승리
    const inGame = this.state.phase === "PLAYING" || this.state.phase === "DEDUCTION";
    if (inGame && id === this.assignedKiller) {
      // 이름이 결과 화면에 나오도록 지우기 전에 끝낸다 (통보 전 3초 안이면 직접 표시)
      this.assignedKiller = "";
      const leaver = this.state.players.get(id);
      finish(this.ctx, "CITIZEN", "살인마가 게임을 떠났습니다.", Date.now());
      if (leaver && this.state.killerName === "(퇴장함)") this.state.killerName = `${leaver.characterName || leaver.nickname} (${leaver.nickname}, 퇴장)`;
      while (this.ctx.announcements.length > 0) this.sendSystem(this.ctx.announcements.shift()!);
    }
    this.state.players.delete(id);
    this.sockets.delete(id);
    this.moveBudgets.delete(id);
    this.ctx.killers.delete(id);
    this.ctx.hadBloodEver.delete(id);
    this.ctx.bloodGrace.delete(id);
    this.ctx.votes.delete(id);
    this.ctx.coop.delete(id);
    this.ctx.flashlightUntil.delete(id);
    this.views.delete(id);
    this.rides.delete(id);
    this.farmJobs.delete(id);
    forgetStamina(this.stamina, id);
    forgetBombOwner(this.ctx.bombs, id);
    forgetCameras(this.ctx, id);
    if (id !== this.hostId) return;
    const next = this.state.players.values().next().value as PlayerState | undefined;
    this.hostId = next?.sessionId ?? null;
    if (next) next.isHost = true;
  }

  onDispose() {
    // 방 코드가 잘못돼 만들기에 실패한 방은 state 가 없다
    if (!this.state) return;
    forgetClues(this.state.corpses.keys());
    releaseCode(this.state.roomCode);
  }

  protected tick(dt: number, now: number) {
    const ctx = this.ctx;
    const arrived = stepSimulation({
      dt,
      now,
      players: this.state.players.values(),
      rides: this.rides,
      npcs: this.state.npcs.values(),
      patrolIndex: this.patrolIndex,
    });
    for (const ride of arrived) this.announceElevator(ride.sessionId, ride.floor, ride.x, ride.y);
    for (const note of stepFarming({ now, players: this.state.players, farmSpots: this.state.farmSpots, spotQueues: this.spotQueues, active: this.farmJobs })) {
      this.sockets.get(note.sessionId)?.send("notice", { text: note.text });
      if (note.cue) this.sockets.get(note.sessionId)?.send("sfx", { cue: note.cue });
    }
    for (const alert of stepHazards({ state: this.state, now, poisons: ctx.poisons, bombs: ctx.bombs })) this.broadcastSound(alert);
    for (const id of disarmDroppedRemotes(this.state, ctx.bombs)) {
      this.sockets.get(id)?.send("myBomb", { bomb: null });
      this.sockets.get(id)?.send("notice", { text: "리모컨이 가방에 없어 설치한 원격폭탄이 해제되었습니다." });
    }
    syncBombRooms(this.state, ctx.bombs);
    for (const note of stepBloodPuddles(this.state.players.values(), this.state.corpses.values(), ctx.hadBloodEver, ctx.bloodGrace, now)) {
      this.sockets.get(note.sessionId)?.send("notice", { text: note.text });
    }
    stepAutoDoors(this.state, now, this.doorNearAt);
    stepIce(ctx, now);
    stepDrying(ctx, dt * 1000);
    for (const msg of stepBracelets(ctx, now)) this.sockets.get(msg.to)?.send(msg.type, msg.payload);
    stepWitness(ctx, this.witnessLog, now, this.witnessAt);
    stepFootprints(ctx, this.footprints, now);
    stepCorpsePins(ctx, now);
    stepPepper(ctx, now);
    stepSprint(ctx, now);
    for (const msg of stepStamina(ctx, this.stamina, dt, now, (id) => isSprinting(ctx, id, now))) this.sockets.get(msg.to)?.send(msg.type, msg.payload);
    for (const msg of stepClusters(ctx, this.clusters, now)) this.sockets.get(msg.to)?.send(msg.type, msg.payload);
    for (const msg of footprintsToSend(ctx, this.footprints, now)) this.sockets.get(msg.to)?.send("footprints", msg.payload);
    for (const msg of stepCctv(ctx, this.cctvWatchers, now, this.cctvAt)) this.sockets.get(msg.to)?.send(msg.type, msg.payload);
    for (const msg of stepCameraViews(ctx)) this.sockets.get(msg.to)?.send(msg.type, msg.payload);
    for (const msg of stepRadar(ctx, this.radarWatchers, now, this.radarAt)) this.sockets.get(msg.to)?.send("radar", { npcs: msg.npcs });
    checkWin(ctx, now);
    // 시야 계산(레이캐스트)은 비싸서 2틱(100ms)마다 한다. VISION_MARGIN 여유로 시야 가장자리 지연을 덮는다.
    this.viewTick = (this.viewTick + 1) % VIEW_EVERY_TICKS;
    if (this.viewTick === 0) updateViews(ctx, this.views, now);
    if (this.state.phase === "RESULT" && now >= this.state.phaseEndsAt) this.backToLobby();
    while (ctx.announcements.length > 0) this.sendSystem(ctx.announcements.shift()!);
  }

  /** 클라이언트가 예측한 내 위치 → 서버 검증 후 반영 (PositionSystem) */
  private handlePosition(client: Client, msg: Msg) {
    const player = this.state.players.get(client.sessionId);
    if (!player) return;
    const now = Date.now();
    // 후추스프레이로 멈췄거나 감시카메라를 보는 동안은 위치를 받지 않는다 (이동 예산도 쌓이지 않게)
    if (isFrozen(this.ctx, client.sessionId, now) || this.ctx.cameraViews.has(client.sessionId)) {
      this.moveBudgets.delete(client.sessionId);
      return;
    }
    const target = msg as { x?: unknown; y?: unknown } | null;
    // 살아 있는 사람이 다가가는 문은 이동 검사 전에 연다 (자동문). 유령은 문을 통과한다.
    if (typeof target?.x === "number" && typeof target?.y === "number" && Math.hypot(target.x - player.x, target.y - player.y) > 0.5) markMoved(this.stamina, client.sessionId, now);
    if (player.isAlive && typeof target?.x === "number" && typeof target?.y === "number" && Math.hypot(target.x - player.x, target.y - player.y) < 400) {
      openDoorsNear(this.state, player.floor, target.x, target.y, now, this.doorNearAt);
    }
    applyClientPosition({
      player,
      msg,
      now,
      budgets: this.moveBudgets,
      riding: this.rides.has(client.sessionId),
      allowKillerRoom: this.ctx.killers.get(client.sessionId) === true,
      blockers: player.isAlive ? moveBlockers(this.state, player.floor as FloorId) : [],
      boost: (isSprinting(this.ctx, client.sessionId, now) ? SPRINT_SPEED_MULT : 1) * runBoost(this.stamina, client.sessionId, player.exhausted),
    });
  }

  /** 플레이어 액션 공통 처리: 결과 안내 + 개별 메시지 + 소리 알림 */
  /**
   * 원작 사죄처럼: 살인마가 첫 살인 전에 한 번 역할을 포기하면 다른 생존자 중에서 살인마를 다시 뽑는다.
   * 누가 포기했는지는 아무에게도 알리지 않는다 (새 살인마에게만 통보).
   */
  private forfeitKiller(player: PlayerState): string {
    const ctx = this.ctx;
    const blocked = forfeitBlock(ctx, player);
    if (blocked) return blocked;
    if (this.forfeitUsed) return "살인마 포기는 한 판에 한 번만 할 수 있습니다.";
    const others = [...this.state.players.values()].filter((p) => p.isAlive && p.sessionId !== player.sessionId);
    if (others.length < 2) return "다른 생존자가 2명 이상일 때만 포기할 수 있습니다.";
    const recent = (id: string) => this.recentKillers.some((k) => k.sessionId === id || k.nickname === this.state.players.get(id)?.nickname);
    const next = others[pickKillerIndex(others.map((p) => p.sessionId), recent)]!;
    this.forfeitUsed = true;
    ctx.killers.set(player.sessionId, false);
    ctx.killers.set(next.sessionId, true);
    ctx.killCooldown.delete(player.sessionId);
    ctx.killCooldown.delete(next.sessionId);
    ctx.stealthUntil.delete(player.sessionId);
    this.radarWatchers.delete(player.sessionId);
    this.assignedKiller = next.sessionId;
    this.recentKillers = [{ sessionId: next.sessionId, nickname: next.nickname }, ...this.recentKillers].slice(0, 3);
    this.sockets.get(player.sessionId)?.send("identity", { isKiller: false });
    this.sockets.get(next.sessionId)?.send("identity", { isKiller: true });
    // 새 살인마도 근접 흉기 1개를 받는다 (가방에 자리가 있을 때)
    const bonus = next.inventory.length < bagLimit(next.job, next.profileReady) ? killerMeleeWeapon() : null;
    if (bonus) next.inventory.push(makeSlot(bonus));
    const gift = bonus ? ` 가방에 ${ITEMS[bonus].name}이(가) 들어왔습니다.` : "";
    this.sockets.get(next.sessionId)?.send("notice", { text: `살인마가 역할을 넘겼습니다. 이제 당신이 살인마입니다!${gift}` });
    return "살인마 역할을 포기했습니다. 이제 당신은 시민입니다. 다른 사람이 새 살인마가 되었습니다.";
  }

  private withPlayer(client: Client, run: (player: PlayerState) => ActionResult | string | null) {
    const player = this.state.players.get(client.sessionId);
    if (!player) return;
    const res = run(player);
    if (!res) return;
    this.acted(typeof res === "string" ? res : res.notice);
    if (typeof res === "string") {
      client.send("notice", { text: res });
      return;
    }
    if (res.notice) client.send("notice", { text: res.notice });
    for (const msg of res.out) this.sockets.get(msg.to)?.send(msg.type, msg.payload);
    for (const alert of res.alerts) this.broadcastSound(alert);
    while (this.ctx.announcements.length > 0) this.sendSystem(this.ctx.announcements.shift()!);
  }

  /** 방금 한 행동의 안내문 (연습방 TutorialRoom 이 단계 확인에 쓴다) */
  protected acted(_text: string): void {}

  /** 이 방에서 막을 행동이면 이유를 돌려준다 (연습방 TutorialRoom 만 쓴다) */
  protected refuse(_action: "useItem" | "callDeduction", _player: PlayerState, _msg: Msg): string | null {
    return null;
  }

  /** NPC·아이템·문·시체·폭탄 등 월드를 처음 상태로 되돌린다. */
  protected resetWorld() {
    this.witnessLog.clear();
    this.jobSkill.readyAt.clear();
    this.jobSkill.newsUsed.clear();
    this.forfeitUsed = false;
    this.footprints = createFootprintLog();
    const state = this.state;
    const ctx = this.ctx;
    forgetClues(state.corpses.keys());
    state.corpses.clear();
    state.bombs.clear();
    state.scorches.clear();
    state.colds.clear();
    state.bombRooms.clear();
    state.corpsePins.clear();
    state.npcs.clear();
    const floors = MAPS[this.mapId()].floors;
    for (const def of NPCS) {
      if (!floors.includes(def.floor)) continue;
      const npc = new NpcState();
      npc.id = def.id;
      npc.name = def.name;
      npc.gender = def.gender;
      npc.floor = def.floor;
      npc.x = def.x;
      npc.y = def.y;
      npc.patrol = def.patrol;
      npc.isAlive = true;
      state.npcs.set(def.id, npc);
    }
    initWorldItems(state, this.spotQueues, floors);
    initDoors(state, floors);
    state.iceMeltsAt = 0;
    this.doorNearAt.clear();
    ctx.killers.clear();
    ctx.hadBloodEver.clear();
    ctx.bloodGrace.clear();
    ctx.poisons.clear();
    ctx.bombs.remote.clear();
    ctx.bombs.timeOwners.clear();
    ctx.laundryLog.length = 0;
    ctx.coop.clear();
    ctx.votes.clear();
    ctx.fuseReadyAt.value = 0;
    this.rides.clear();
    this.farmJobs.clear();
    this.patrolIndex.clear();
    state.playerKillUsed = false;
    state.deductionUsed = false;
    state.deathCount = 0;
    for (const map of [ctx.stealthOffers, ctx.stealthUntil, ctx.stealReadyAt, ctx.wetLeft, ctx.surveillanceReadyAt, ctx.frozenUntil, ctx.sprintUntil]) map.clear();
    resetStamina(this.stamina);
    this.clusters = newClusterState();
    for (const p of this.state.players.values()) {
      p.stunned = false;
      p.sprinting = false;
      p.stamina = 100;
      p.exhausted = false;
    }
    ctx.bracelets.length = 0;
    clearCameras(ctx);
    ctx.bombs.dryIce.length = 0;
    this.killerTimer?.clear();
    state.phaseEndsAt = 0;
    state.blackout = false;
    ctx.killCooldown.clear();
    ctx.flashlightUntil.clear();
    state.deductionReadyAt = 0;
    state.votesCast = 0;
    state.winner = "";
    state.resultText = "";
    state.killerName = "";
  }

  protected backToLobby() {
    this.resetWorld();
    this.state.phase = "LOBBY";
    let index = 0;
    for (const player of this.state.players.values()) {
      const spot = lobbySpot(index++, this.mapId());
      warpPlayer(player, spot.floor, spot.x, spot.y);
      player.isAlive = true;
      player.hasMud = false;
      player.hasDust = false;
      player.hasBlood = false;
      player.isWet = false;
      player.farmingUntil = 0;
      player.characterName = "";
      player.age = 0;
      player.ageBand = -1;
      player.gender = "";
      player.job = "";
      player.profileReady = false;
      player.inventory.clear();
    }
    for (const socket of this.sockets.values()) {
      socket.send("myBomb", { bomb: null });
      socket.send("myCameras", { cameras: [] });
      socket.send("cameraView", { camera: null });
    }
    void this.unlock();
    this.sendSystem("로비로 돌아왔습니다. 방장이 다시 시작할 수 있습니다.");
  }

  private mapId() {
    return isMapId(this.state.mapId) ? this.state.mapId : "MANSION";
  }

  /** 방장이 로비에서 맵을 고른다. 고른 맵의 로비로 모두 옮긴다. */
  private handleSetMap(client: Client, mapId: unknown) {
    if (client.sessionId !== this.hostId || this.state.phase !== "LOBBY") {
      client.send("notice", { text: "방장만 로비에서 맵을 고를 수 있습니다." });
      return;
    }
    if (!isMapId(mapId) || mapId === this.state.mapId) return;
    this.state.mapId = mapId;
    this.resetWorld();
    let index = 0;
    for (const player of this.state.players.values()) {
      const spot = lobbySpot(index++, mapId);
      warpPlayer(player, spot.floor, spot.x, spot.y);
    }
    this.sendSystem(`맵이 「${MAPS[mapId].name}」(으)로 바뀌었습니다.`);
  }

  private handleSetDeductionMin(client: Client, value: unknown) {
    if (client.sessionId !== this.hostId || this.state.phase !== "LOBBY") {
      client.send("notice", { text: "방장만 로비에서 추리대 조건을 바꿀 수 있습니다." });
      return;
    }
    if (value === 1 || value === 2 || value === 3) this.state.deductionMinNpc = value;
  }

  private handleSetSoundDirection(client: Client, value: unknown) {
    if (client.sessionId !== this.hostId || this.state.phase !== "LOBBY") {
      client.send("notice", { text: "방장만 로비에서 소리 방향 표시를 바꿀 수 있습니다." });
      return;
    }
    if (typeof value === "boolean") this.state.soundDirection = value;
  }

  private handleSetKillMode(client: Client, mode: unknown) {
    if (client.sessionId !== this.hostId || this.state.phase !== "LOBBY") {
      client.send("notice", { text: "방장만 로비에서 살인 모드를 바꿀 수 있습니다." });
      return;
    }
    if (isPlayerKillMode(mode)) this.state.playerKillMode = mode;
  }

  protected handleStart(client: Client) {
    if (client.sessionId !== this.hostId || this.state.phase !== "LOBBY") {
      client.send("notice", { text: "방장만 게임을 시작할 수 있습니다." });
      return;
    }
    const ids = [...this.state.players.keys()];
    if (ids.length < MIN_PLAYERS) {
      client.send("notice", { text: `${MIN_PLAYERS}명 이상 모여야 시작할 수 있습니다. (정식 인원 4~10명)` });
      return;
    }
    if ([...this.state.players.values()].some((p) => !p.connected)) {
      client.send("notice", { text: "연결이 끊긴 사람이 있습니다. 돌아오거나 30초가 지난 뒤 시작해 주세요. (명단의 ✕ 로 바로 내보낼 수 있습니다)" });
      return;
    }
    this.resetWorld();
    // 최근 3판 살인마(세션 또는 같은 닉네임)는 1% 확률로만 다시 살인마가 된다
    const recent = (id: string) => this.recentKillers.some((k) => k.sessionId === id || k.nickname === this.state.players.get(id)?.nickname);
    const assigned = assignProfiles(ids, recent, { noSoldier: this.state.playerKillMode === "FORBIDDEN" });
    this.assignedKiller = assigned.find((profile) => profile.isKiller)?.sessionId ?? "";
    const killerPlayer = this.state.players.get(this.assignedKiller);
    if (killerPlayer) this.recentKillers = [{ sessionId: killerPlayer.sessionId, nickname: killerPlayer.nickname }, ...this.recentKillers].slice(0, 3);
    for (const profile of assigned) {
      const player = this.state.players.get(profile.sessionId);
      if (!player) continue;
      player.characterName = profile.characterName;
      player.age = profile.age;
      player.ageBand = ageBandOf(profile.age);
      player.gender = profile.gender;
      player.job = profile.job;
      player.profileReady = true;
      // 로비에서 돌아다니다 묻은 것은 단서가 되지 않게 지운다
      player.hasMud = false;
      player.hasDust = false;
      grantStartingItems(player, undefined, profile.isKiller);
    }
    // 기획 1-1: 도구 지급·프로필 배정 후 "잠시 뒤" 살인마를 정해 본인에게만 통보
    this.killerTimer = this.clock.setTimeout(() => {
      if (this.state.phase !== "PLAYING") return;
      for (const profile of assigned) {
        if (!this.state.players.has(profile.sessionId)) continue;
        this.ctx.killers.set(profile.sessionId, profile.isKiller);
        this.sockets.get(profile.sessionId)?.send("identity", { isKiller: profile.isKiller });
      }
    }, KILLER_REVEAL_DELAY_MS);
    const spawns = drawSpawns(ids.length, this.mapId());
    ids.forEach((id, index) => {
      const player = this.state.players.get(id);
      const spot = spawns[index];
      if (!player || !spot) return;
      warpPlayer(player, spot.floor, spot.x, spot.y);
    });
    this.state.phase = "PLAYING";
    this.state.phaseEndsAt = Date.now() + NO_KILL_LIMIT_MS;
    this.state.killWinDeaths = killWinDeathsFor(ids.length);
    this.ctx.startPlayers = ids.length;
    void this.lock();
    this.sendSystem(`게임이 시작되었습니다. 규칙: ${killModeLabel(this.state.playerKillMode as PlayerKillMode)}`);
  }

  /** 방 안에서 닉네임 바꾸기. 게임 중에는 누가 누구인지 헷갈리지 않게 막는다. */
  private handleRename(client: Client, raw: unknown) {
    const player = this.state.players.get(client.sessionId);
    if (!player) return;
    if (this.state.phase === "PLAYING" || this.state.phase === "DEDUCTION") {
      client.send("notice", { text: "게임 중에는 닉네임을 바꿀 수 없습니다. 로비에서 바꿔 주세요." });
      return;
    }
    const next = sanitizeNickname(raw);
    if (next === player.nickname) return;
    const before = player.nickname;
    player.nickname = next;
    this.sendSystem(`${before}님이 닉네임을 ${next}(으)로 바꿨습니다.`);
  }

  private handleChat(client: Client, raw: unknown, whisper = false) {
    const text = parseChatText(raw);
    const player = this.state.players.get(client.sessionId);
    if (!text || !player) return;
    // 속삭임: 게임 중 살아 있는 사람이 쓰면 같은 층 220px 안의 산 사람에게만 간다
    if (whisper && player.isAlive && (this.state.phase === "PLAYING" || this.state.phase === "DEDUCTION")) {
      const payload: ChatMessage = { channel: "WHISPER", sender: player.nickname, text, at: Date.now() };
      let heard = 0;
      for (const other of this.state.players.values()) {
        if (!other.isAlive || other.floor !== player.floor || Math.hypot(other.x - player.x, other.y - player.y) > WHISPER_RANGE) continue;
        this.sockets.get(other.sessionId)?.send("chat", payload);
        if (other !== player) heard += 1;
      }
      if (heard === 0) client.send("notice", { text: "가까이(220px) 아무도 없어 속삭임을 들은 사람이 없습니다." });
      return;
    }
    const channel = channelFor(player.isAlive);
    const payload: ChatMessage = { channel, sender: player.nickname, text, at: Date.now() };
    for (const other of this.state.players.values()) {
      if (canReceive(channel, other.isAlive)) this.sockets.get(other.sessionId)?.send("chat", payload);
    }
  }

  private handleDebugAlive(client: Client, alive: unknown) {
    // 테스트 전용: 배포 서버에서는 꺼져 있다(치트 방지). 로컬에서 ALLOW_DEBUG=1 로 켠다.
    if (process.env.ALLOW_DEBUG !== "1") return;
    if (this.state.phase !== "PLAYING" || typeof alive !== "boolean") return;
    const player = this.state.players.get(client.sessionId);
    if (!player) return;
    player.isAlive = alive;
    client.send("notice", { text: alive ? "테스트: 생존 상태입니다." : "테스트: 사망 처리입니다." });
  }

  private handleTravel(client: Client, portalId: unknown, destFloor: unknown) {
    const player = this.state.players.get(client.sessionId);
    if (!player) return;
    if (isFrozen(this.ctx, client.sessionId, Date.now())) {
      client.send("notice", { text: "후추스프레이 때문에 움직일 수 없습니다." });
      return;
    }
    const text = applyClientTravel({
      player,
      portalId,
      destFloor,
      riding: this.rides.has(client.sessionId),
      now: Date.now(),
      beginRide: (ride) => this.rides.set(client.sessionId, ride),
    });
    if (text) client.send("notice", { text });
  }

  private handleFarm(client: Client, spotId: unknown) {
    const player = this.state.players.get(client.sessionId);
    if (!player || typeof spotId !== "string") return;
    if (this.state.phase !== "PLAYING" && this.state.phase !== "DEDUCTION") {
      client.send("notice", { text: "게임이 시작된 뒤에 파밍할 수 있습니다." });
      return;
    }
    const err = beginFarm({
      player,
      spot: this.state.farmSpots.get(spotId),
      queue: this.spotQueues.get(spotId),
      active: this.farmJobs,
      now: Date.now(),
      blockers: sightBlockers(this.state, player.floor),
      isKiller: this.ctx.killers.get(player.sessionId) === true,
    });
    if (err) client.send("notice", { text: err });
  }

  private handleTrash(client: Client, mode: "drop" | "take", binId: unknown, slotUid: unknown) {
    const player = this.state.players.get(client.sessionId);
    if (!player || typeof binId !== "string" || typeof slotUid !== "string") return;
    if (this.state.phase !== "PLAYING" && this.state.phase !== "DEDUCTION") {
      client.send("notice", { text: "게임이 시작된 뒤에 쓰레기통을 쓸 수 있습니다." });
      return;
    }
    const bin = this.state.trashBins.get(binId);
    const blockers = sightBlockers(this.state, player.floor);
    client.send("notice", {
      text: mode === "drop" ? dropToTrash(player, bin, slotUid, blockers) : takeFromTrash(player, bin, slotUid, blockers),
    });
  }

  private announceElevator(sessionId: string, floor: FloorId, x: number, y: number) {
    const spot = elevatorLanding(floor) ?? { x, y };
    for (const id of playersNearElevator(this.state.players.values(), floor, spot.x, spot.y, sessionId)) {
      this.sockets.get(id)?.send("notice", { text: "엘리베이터 문이 열렸습니다." });
      this.sockets.get(id)?.send("sound", { kind: "ELEVATOR", sameFloor: true });
    }
  }

  protected broadcastSound(alert: SoundAlert) {
    for (const player of this.state.players.values()) {
      const text = formatAlert(alert, player.profileReady && player.job === "REPORTER");
      const socket = this.sockets.get(player.sessionId);
      socket?.send("chat", { channel: "SYSTEM", sender: "알림", text, at: Date.now() });
      const where = this.state.soundDirection ? { floor: alert.floor, x: alert.x, y: alert.y } : {};
      socket?.send("sound", { kind: alert.kind, sameFloor: player.floor === alert.floor, female: alert.female, ...where });
    }
  }

  private sendSystem(text: string) {
    const payload: ChatMessage = { channel: "SYSTEM", sender: "시스템", text, at: Date.now() };
    for (const socket of this.sockets.values()) socket.send("chat", payload);
  }
}

/** 겉모습 나이대 (신분증 사진과 같은 구간) */
function ageBandOf(age: number): number {
  return age <= 26 ? 0 : age <= 36 ? 1 : age <= 46 ? 2 : 3;
}
