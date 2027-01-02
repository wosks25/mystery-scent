import {
  ITEMS,
  type FootprintMessage,
  isItemId,
  BLACKOUT_FLOORS,
  BLACKOUT_VISION_RADIUS,
  BLOOD_PUDDLE_RADIUS,
  DOORS,
  VISION_RADIUS,
  nearDoor,
  FURNITURE,
  distanceToFurniture,
  doorSightBlockers,
  INTERACT_RADIUS,
  INVESTIGATE_RADIUS,
  LANDMARKS,
  PLAYER_SIZE,
  WORLD_H,
  WORLD_W,
  ZONES,
  hasLineOfSight,
  nearestPortal,
  pointInPolygon,
  visibilityPolygon,
  type FloorId,
  type MyBombMessage,
  type MyCamera,
  type PlayerView,
  type RoomView,
  type VisionPoint,
  type Wall,
  RUN_SPEED_MULT,
  SPRINT_SPEED_MULT,
} from "@mystery/shared";
import { GuideMarker } from "./GuideMarker";
import { SoundCompass } from "./SoundCompass";
import Phaser from "phaser";
import { eventBus, type NearbyTarget, type SelectedActor } from "../bridge/EventBus";
import { serverNow } from "../bridge/serverClock";
import { CameraLayer } from "./CameraLayer";
import { ActorSprite } from "./ActorSprite";
import { LocalPrediction } from "./Prediction";
import { SceneFx } from "./SceneFx";
import { ScorchLayer } from "./ScorchLayer";
import { SoundFx, loadSfx } from "./SoundFx";
import { applyPixelFilters, createAnimations, createFireAnimation, preloadAssets } from "./assets";
import { npcLook, playerLook } from "./looks";
import { labelPx } from "../bridge/uiScalePref";
import { drawFloorScene, label as makeLabel } from "./WorldView";

interface PropNode {
  body: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
}

interface CorpseGraphic {
  puddle?: Phaser.GameObjects.Image;
  body: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.Text;
}

const NPC_CLOTH = 0x94a3b8;
/** 가구는 넓어서 가장자리 거리로 재면 다른 대상보다 쉽게 잡힌다. 약간 불리하게 둔다. */
const FURNITURE_BIAS = 24;
/** 키를 뗀 뒤 서버 좌표로 맞추기 시작할 때까지 기다리는 시간 (왕복 지연보다 넉넉히) */
const SETTLE_DELAY_MS = 500;
/** 내 위치를 서버에 보내는 간격 (서버 틱과 같은 50ms) */
const POS_SEND_MS = 50;
/** 멈춘 뒤 서버가 덜 따라왔을 때 다시 보내는 간격 */
const POS_RESEND_MS = 200;
/** 카메라 보기를 누른 뒤 서버 답을 기다리는 최대 시간 */
const CAMERA_WAIT_MS = 800;
const PATROL_CLOTH = 0x3b82f6;

/** 어둠 막은 걷는 동안 매 프레임 다시 칠하므로 절반 해상도(넓이 1/4)로 그려 2배로 늘린다 */
const FOG_RES = 0.5;
/** 시야 가장자리에 겹쳐 지우는 선 [굵기, 세기] */
const FOG_EDGE = [[5, 0.3], [2.5, 0.4]] as const;

export class MainScene extends Phaser.Scene {
  private actors = new Map<string, ActorSprite>();
  private props = new Map<string, PropNode>();
  private corpses = new Map<string, CorpseGraphic>();
  private bombs = new Map<string, Phaser.GameObjects.Image>();
  private doors = new Map<string, Phaser.GameObjects.TileSprite>();
  /** 현재 층의 문 시야 차단물 (닫힌 문 / 열린 문짝) */
  private sightWalls: Wall[] = [];
  private doorKey = "";
  private isKiller = false;
  private stealthUntil = 0;
  /** 그래픽 연출 (색보정·접지 음영·조명·파티클) */
  private fx?: SceneFx;
  /** 마지막으로 움직인 방향 (손전등 원뿔 방향, 라디안) */
  private faceAngle = Math.PI / 2;
  /** 지금까지 목록에서 본 시체 id (새로 생긴 시체에만 핏방울을 튀긴다) */
  private knownCorpses = new Set<string>();
  private flashlightUntil = 0;
  private blackout = false;
  private myBomb: MyBombMessage["bomb"] = null;
  private lastView: RoomView | null = null;
  /** 벽에 막히는 시야 다각형. null 이면 시야 제한 없음(유령/접속 전). */
  private vision: VisionPoint[] | null = null;
  private visionKey = "";
  private fog?: Phaser.GameObjects.RenderTexture;
  private visionShape?: Phaser.GameObjects.Graphics;
  /** 시야 밖 어둠 위에 흐릿하게 남겨 둘 벽·문 윤곽 */
  private wallGhost?: Phaser.GameObjects.Graphics;
  /** 닫힌 문 테두리·손잡이 (벽과 구분) */
  private doorMarks?: Phaser.GameObjects.Graphics;
  /** 열린 문 id (서버 상태) — 내 캐릭터 예측 이동용 */
  private openDoors = new Set<string>();
  private readonly prediction = new LocalPrediction();
  private scorchLayer?: ScorchLayer;
  /** 감시카메라: 붉은 점 · 내 카메라 · 카메라 시점 */
  private cams?: CameraLayer;
  /** 카메라 보기를 누르고 서버 답을 기다리는 동안 제자리에 멈춘다 (performance.now 기준) */
  private camPendingUntil = 0;
  /** 폭탄이 설치된 방 경고 (안개 위에 그려 누구나 본다) */
  private bombRoomGfx?: Phaser.GameObjects.Graphics;
  private bombRoomLabels: Phaser.GameObjects.Text[] = [];
  /** 발자국 (피 빨강 · 흙 갈색 · 물자국 하늘색) */
  private footprintGfx?: Phaser.GameObjects.Graphics;
  private sfx?: SoundFx;
  private lastStepAt = 0;
  private lastMoveAt = 0;
  private sentAt = 0;
  private sentX = 0;
  private sentY = 0;
  private me: RoomView["players"][number] | undefined;
  private sessionId = "";
  private chatFocused = false;
  private axisX = 0;
  private axisY = 0;
  private joyX = 0;
  private joyY = 0;
  private drawnFloor = "";
  private lastNearbyKey = "";
  private selected: SelectedActor | null = null;
  private mapNodes: Phaser.GameObjects.GameObject[] = [];
  private followed?: Phaser.GameObjects.Container;
  /** 유령 관전 중인 플레이어 sessionId */
  private spectateId: string | null = null;
  private compass?: SoundCompass;
  /** 튜토리얼 목표 표시 */
  private guide?: GuideMarker;
  /** 후추스프레이로 멈춘 내 캐릭터가 풀리는 시각 (performance.now 기준) */
  private frozenUntil = 0;
  /** 학생 전력 질주가 끝나는 시각 (performance.now 기준) */
  private sprintUntil = 0;
  /** 휴대폰 [달리기] 버튼 */
  private runToggle = false;
  /** 서버에 마지막으로 알린 달리기 상태 */
  private runSent = false;
  private unsubscribe: Array<() => void> = [];
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };
  private interactKey?: Phaser.Input.Keyboard.Key;

  constructor() {
    super("main");
  }

  preload() {
    preloadAssets(this.load);
    loadSfx(this.load);
  }

  create() {
    createAnimations(this.anims);
    applyPixelFilters(this.textures);
    createFireAnimation(this.anims);
    this.scorchLayer = new ScorchLayer(this);
    this.cams = new CameraLayer(this);
    this.bombRoomGfx = this.add.graphics().setDepth(21);
    this.footprintGfx = this.add.graphics().setDepth(4);
    this.sfx = new SoundFx(this);
    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.cursors = keyboard.createCursorKeys();
      this.wasd = keyboard.addKeys("W,A,S,D") as MainScene["wasd"];
      this.interactKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
      // JustDown 폴링은 한 프레임 안에 눌렀다 떼면 입력을 잃는다(onUp 이 _justDown 을 지움).
      // 키가 눌리는 순간의 이벤트로 받아 짧은 입력도 놓치지 않는다.
      this.interactKey.on(Phaser.Input.Keyboard.Events.DOWN, () => {
        if (!this.chatFocused && this.lastNearbyKey) eventBus.emit("ui:interact", null);
      });
      // Phaser 는 방향키·Space·Shift·WASD·E 를 창 전체에서 가로채(preventDefault) 채팅 칸에 띄어쓰기·글자가 안 들어간다.
      // 글자 입력 칸에 있는 동안은 가로채기를 끈다.
      const typing = (target: EventTarget | null) => target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
      const onFocusIn = (event: FocusEvent) => { if (typing(event.target)) keyboard.disableGlobalCapture(); };
      const onFocusOut = (event: FocusEvent) => { if (typing(event.target)) keyboard.enableGlobalCapture(); };
      document.addEventListener("focusin", onFocusIn);
      document.addEventListener("focusout", onFocusOut);
      this.unsubscribe.push(() => {
        document.removeEventListener("focusin", onFocusIn);
        document.removeEventListener("focusout", onFocusOut);
      });
      if (typing(document.activeElement)) keyboard.disableGlobalCapture();
    }
    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);
    this.fx = new SceneFx(this);
    this.unsubscribe.push(eventBus.on("ui:scale", () => this.refitLabels()));
    this.unsubscribe.push(eventBus.on("graphics:setQuality", (quality) => this.fx?.setQuality(quality)));
    this.scale.on("resize", () => this.fitZoom());
    this.fitZoom();
    // 시야 밖 어둠: 월드 크기 렌더텍스처를 검게 채운 뒤 시야 다각형만큼 지운다.
    this.fog = this.add.renderTexture(0, 0, WORLD_W * FOG_RES, WORLD_H * FOG_RES).setOrigin(0, 0).setScale(1 / FOG_RES).setDepth(20);
    this.visionShape = this.add.graphics().setVisible(false).setScale(FOG_RES);
    this.wallGhost = this.add.graphics().setVisible(false).setScale(FOG_RES);
    this.doorMarks = this.add.graphics().setDepth(1.25);
    this.unsubscribe.push(eventBus.on("state", (view) => this.apply(view)));
    this.unsubscribe.push(eventBus.on("footprints", (message) => this.drawFootprints(message)));
    this.compass = new SoundCompass(this);
    this.guide = new GuideMarker(this);
    this.unsubscribe.push(eventBus.on("tutorial", (message) => this.guide?.set(message?.target ?? null)));
    this.unsubscribe.push(eventBus.on("sound", (message) => {
      this.sfx?.onNetSound(message);
      this.compass?.add(message);
      if (this.drawnFloor) this.fx?.onSound(message, this.drawnFloor as FloorId);
    }));
    this.unsubscribe.push(eventBus.on("sfx", (message) => this.sfx?.onCue(message.cue)));
    this.unsubscribe.push(eventBus.on("clue", (message) => { if (!message.silent) this.sfx?.onCue("RESULT"); }));
    this.unsubscribe.push(eventBus.on("ui:muted", (muted) => this.sfx?.setMuted(muted)));
    this.unsubscribe.push(eventBus.on("ui:volume", (volume) => this.sfx?.setVolume(volume)));
    this.unsubscribe.push(eventBus.on("ui:stepVolume", (volume) => this.sfx?.setStepVolume(volume)));
    this.unsubscribe.push(eventBus.on("ui:spectate", ({ targetId }) => { this.spectateId = targetId; }));
    this.unsubscribe.push(eventBus.on("identity", ({ isKiller }) => {
      this.isKiller = isKiller;
    }));
    this.unsubscribe.push(eventBus.on("stealth", ({ stealthUntil }) => {
      this.stealthUntil = stealthUntil;
    }));
    this.unsubscribe.push(eventBus.on("frozen", ({ ms }) => { this.frozenUntil = performance.now() + ms; }));
    this.unsubscribe.push(eventBus.on("sprint", ({ ms }) => { this.sprintUntil = performance.now() + ms; }));
    this.unsubscribe.push(eventBus.on("ui:runToggle", (on) => { this.runToggle = on; }));
    this.unsubscribe.push(eventBus.on("flashlight", ({ until }) => {
      this.flashlightUntil = until;
    }));
    this.unsubscribe.push(eventBus.on("myBomb", ({ bomb }) => {
      this.myBomb = bomb;
      if (this.lastView) this.apply(this.lastView);
    }));
    this.unsubscribe.push(eventBus.on("myCameras", ({ cameras }) => {
      if (this.cams) this.cams.mine = cameras;
      if (this.lastView) this.apply(this.lastView);
    }));
    this.unsubscribe.push(eventBus.on("ui:cameraView", ({ cameraId }) => {
      if (cameraId) this.camPendingUntil = performance.now() + CAMERA_WAIT_MS;
    }));
    this.unsubscribe.push(eventBus.on("cameraView", ({ camera }) => {
      if (!this.cams || (!camera && !this.cams.viewing)) return;
      this.cams.watch(camera);
      if (this.lastView) this.apply(this.lastView);
      // 먼 거리를 미끄러지지 않고 바로 옮겨 본다
      if (this.followed) this.cameras.main.centerOn(this.followed.x, this.followed.y);
    }));
    this.unsubscribe.push(eventBus.on("ui:joystick", ({ x, y }) => {
      this.joyX = x;
      this.joyY = y;
    }));
    this.unsubscribe.push(eventBus.on("session", ({ sessionId }) => {
      this.sessionId = sessionId;
    }));
    this.unsubscribe.push(eventBus.on("ui:chatFocus", (focused) => {
      this.chatFocused = focused;
      if (focused) this.publishAxis(0, 0);
    }));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const off of this.unsubscribe) off();
      this.fx?.destroy();
      this.fx = undefined;
    });
    eventBus.emit("game:ready", null);
  }

  update(_time: number, delta: number) {
    if (this.drawnFloor) this.compass?.draw(this.drawnFloor as FloorId);
    this.guide?.draw(this.drawnFloor);
    this.cams?.draw();
    for (const actor of this.actors.values()) actor.step(delta);
    if (!this.cursors || !this.wasd) return;
    let x = 0;
    let y = 0;
    if (!this.chatFocused && !this.cams?.viewing && performance.now() >= this.camPendingUntil) {
      if (this.cursors.left.isDown || this.wasd.A.isDown) x -= 1;
      if (this.cursors.right.isDown || this.wasd.D.isDown) x += 1;
      if (this.cursors.up.isDown || this.wasd.W.isDown) y -= 1;
      if (this.cursors.down.isDown || this.wasd.S.isDown) y += 1;
      // 키보드 입력이 없으면 모바일 조이스틱 축을 쓴다.
      if (x === 0 && y === 0) {
        x = this.joyX;
        y = this.joyY;
      }
    }
    this.publishAxis(x, y);
    const runWanted = !this.chatFocused && (this.runToggle || Boolean(this.cursors.shift?.isDown));
    if (runWanted !== this.runSent) {
      this.runSent = runWanted;
      eventBus.emit("ui:run", { on: runWanted });
    }
    this.stepPrediction();
    this.updateFx();
  }

  /** 그래픽 연출에 이번 프레임 상태를 넘긴다 (규칙과 무관한 순수 연출) */
  private updateFx() {
    if (!this.fx || !this.drawnFloor) return;
    const floor = this.drawnFloor as FloorId;
    const me = this.me;
    const now = serverNow();
    const alive = Boolean(me && me.isAlive && this.prediction.floor === floor && !this.spectateId && !this.cams?.viewing);
    const flashlight = alive && this.flashlightUntil > now;
    this.fx.update({
      floor,
      me: alive ? { x: this.prediction.x, y: this.prediction.y } : null,
      flashlight,
      angle: this.faceAngle,
      blackout: this.blackout && BLACKOUT_FLOORS.includes(floor),
      dark: this.blackout && BLACKOUT_FLOORS.includes(floor) && (Boolean(this.cams?.viewing) || (alive && !this.isKiller && !flashlight)),
      stealth: alive && this.stealthUntil > now,
    });
  }

  /** 달리기 키를 누르고 있고 스태미너가 남아 있으면 달린다 (서버도 같은 기준으로 검증) */
  private canRun(me: PlayerView): boolean {
    return this.runSent && me.isAlive && !me.exhausted && me.stamina > 0;
  }

  /** 내 캐릭터를 입력 즉시 움직이고(예측), 시야도 예측 위치 기준으로 다시 그린다. */
  private stepPrediction() {
    // Phaser 의 delta 는 느린 프레임에서 잘려(smoothStep) 실제 경과 시간보다 작다.
    // 서버와 같은 속도로 움직이도록 실제 시계로 잰다.
    const now = performance.now();
    const elapsed = this.lastStepAt ? now - this.lastStepAt : 0;
    this.lastStepAt = now;
    const me = this.me;
    const actor = me ? this.actors.get(me.sessionId) : undefined;
    if (!me || !actor || this.prediction.floor !== me.floor) return;
    const frozen = now < this.frozenUntil;
    this.prediction.step(frozen ? 0 : this.axisX, frozen ? 0 : this.axisY, elapsed / 1000, {
      fast: me.profileReady && me.job === "STUDENT",
      killer: this.isKiller,
      blockers: this.predictedDoorBlockers(me),
      boost: (now < this.sprintUntil ? SPRINT_SPEED_MULT : 1) * (this.canRun(me) ? RUN_SPEED_MULT : 1),
    });
    actor.place(this.prediction.x, this.prediction.y);
    this.sfx?.steps("me", this.prediction.x, this.prediction.y, this.prediction.x, this.prediction.y, !me.isAlive, now < this.sprintUntil || this.canRun(me));
    this.sendPosition(now, me.warp);
    this.updateVision(this.predictedMe());
  }

  /**
   * 움직이는 동안 초당 20번 보낸다. 멈춘 뒤에도 서버 위치가 아직 내 위치와 다르면
   * (네트워크 지연으로 서버가 덜 따라온 경우) 맞을 때까지 0.2초마다 다시 보낸다.
   */
  private sendPosition(now: number, warp: number) {
    const { x, y, floor } = this.prediction;
    const me = this.me;
    if (!floor || !me) return;
    const moved = Math.hypot(x - this.sentX, y - this.sentY) > 0.5;
    const serverBehind = Math.hypot(x - me.x, y - me.y) > 1;
    if (moved ? now - this.sentAt < POS_SEND_MS : !serverBehind || now - this.sentAt < POS_RESEND_MS) return;
    this.sentAt = now;
    this.sentX = x;
    this.sentY = y;
    eventBus.emit("pos", { x, y, floor, warp });
  }

  /**
   * 내 이동을 막는 닫힌 문. 자동문이라 내가 반경 안에 들어가면 서버가 열어 줄 것이므로 막지 않는다.
   * 유령은 문을 통과한다. (서버 GameRoom.handlePosition 과 같은 규칙)
   */
  private predictedDoorBlockers(me: RoomView["players"][number]): Wall[] {
    if (!me.isAlive) return [];
    const { x, y } = this.prediction;
    return DOORS.filter((door) => door.floor === me.floor && !this.openDoors.has(door.id) && !nearDoor(door, x, y)).map((door) => door.closed);
  }

  /** 서버 좌표 대신 예측 좌표를 쓴 내 정보 */
  private predictedMe(): RoomView["players"][number] | undefined {
    const me = this.me;
    if (!me || this.prediction.floor !== me.floor) return me;
    return { ...me, x: this.prediction.x, y: this.prediction.y };
  }

  private publishAxis(x: number, y: number) {
    if (x !== 0 || y !== 0) this.faceAngle = Math.atan2(y, x);
    if (x !== 0 || y !== 0 || this.axisX !== 0 || this.axisY !== 0) this.lastMoveAt = performance.now();
    this.axisX = x;
    this.axisY = y;
  }

  /**
   * 화면에 존 전체의 1/3 이하만 보이게 하되(기획), 시야 원(반경 320px)이 화면 짧은 변에 꽉 차도록 맞춘다.
   * 휴대폰처럼 작은 화면에서도 캐릭터가 너무 작아지지 않는다.
   */
  private fitZoom() {
    const camera = this.cameras.main;
    const third = Math.sqrt((camera.width * camera.height) / ((WORLD_W * WORLD_H) / 3));
    const vision = Math.min(camera.width, camera.height) / (VISION_RADIUS * 2 * 1.1);
    camera.setZoom(Math.max(third, vision, 0.2));
  }

  /** 글씨 크기 설정이 바뀌면 이름표를 새 크기로 만든다 (나머지는 다음 상태 갱신 때 다시 그려진다) */
  private refitLabels() {
    for (const actor of this.actors.values()) actor.refitLabel();
    for (const store of [this.props, this.corpses]) {
      for (const node of store.values()) node.label.setFontSize(labelPx(13));
    }
    if (this.drawnFloor) this.drawFloor(this.drawnFloor as FloorId);
  }

  private drawFloor(floor: FloorId) {
    for (const node of this.mapNodes) node.destroy();
    this.scorchLayer?.clear();
    this.mapNodes = drawFloorScene(this, floor);
    this.drawnFloor = floor;
    this.fx?.onFloor(floor, this.mapNodes);
  }

  private apply(view: RoomView) {
    this.lastView = view;
    this.blackout = view.blackout && view.phase !== "LOBBY";
    if (view.phase === "LOBBY") {
      this.isKiller = false;
      this.flashlightUntil = 0;
      this.knownCorpses.clear();
      if (this.cams) this.cams.mine = [];
      this.cams?.watch(null);
    }
    const serverMe = view.players.find((player) => player.sessionId === this.sessionId);
    this.me = serverMe;
    // 키를 뗀 직후에는 서버 좌표가 아직 따라오는 중이므로 잠시 '움직이는 중'으로 본다.
    const moving = this.axisX !== 0 || this.axisY !== 0 || performance.now() - this.lastMoveAt < SETTLE_DELAY_MS;
    if (serverMe) this.prediction.reconcile(serverMe.floor, serverMe.x, serverMe.y, serverMe.warp, moving, performance.now());
    else this.prediction.reset();
    const me = this.predictedMe();
    // 유령 관전: 살아 있는 대상의 층을 보여주고 카메라가 대상을 따라간다.
    const watched = serverMe && !serverMe.isAlive && this.spectateId
      ? view.players.find((p) => p.sessionId === this.spectateId && p.isAlive)
      : undefined;
    if (!watched) this.spectateId = null;
    const floor = this.cams?.viewing?.floor ?? watched?.floor ?? me?.floor ?? "FLOOR_1";
    if (floor !== this.drawnFloor) this.drawFloor(floor);
    this.syncDoors(view, floor);
    this.updateVision(me);

    this.syncScorches(view, floor, me);
    this.fx?.syncColds(view.colds, floor, serverNow());
    this.syncBombRooms(view, floor);
    this.syncProps(view, floor);
    this.syncCorpses(view, floor);
    this.syncBombs(view, floor);
    this.cams?.sync(view.cameraLights, floor, (x, y) => this.canSee(x, y));
    this.syncActors(view, floor);
    if (this.cams?.viewing) this.follow(this.cams.anchor);
    // 카메라로 보는 동안에는 손이 닿는 물건이 없다
    this.syncNearby(view, this.cams?.viewing ? undefined : me, this.sightWalls);
  }

  private updateVision(me: RoomView["players"][number] | undefined) {
    const limited = Boolean(me && me.isAlive);
    const now = serverNow();
    // 정전: 실내 1~4층만 어두워진다. 살인마는 영향 없음, 손전등 사용 중에도 정상 시야.
    const camera = this.cams?.viewing;
    // 감시카메라로 보는 중이면 카메라 자리에서 본다 (서버 VisionSystem.eyeOf 와 같은 규칙)
    const eye = camera ?? me;
    const dark = Boolean(eye && this.blackout && BLACKOUT_FLOORS.includes(eye.floor) && (camera || (!this.isKiller && this.flashlightUntil <= now)));
    const radius = dark ? BLACKOUT_VISION_RADIUS : VISION_RADIUS;
    const key = eye && limited ? `${eye.floor}:${Math.round(eye.x / 2)}:${Math.round(eye.y / 2)}:${this.doorKey}:${radius}` : "free";
    if (key === this.visionKey) return;
    this.visionKey = key;
    this.vision = eye && limited ? visibilityPolygon(eye.floor, eye.x, eye.y, radius, this.sightWalls) : null;
    const fog = this.fog;
    const shape = this.visionShape;
    if (!fog || !shape) return;
    fog.setVisible(this.vision !== null);
    if (!this.vision) return;
    // 시야 밖: 완전히 검게 칠한 뒤 벽·문 윤곽만 흐릿하게 남긴다.
    fog.fill(0x000000, 1);
    if (this.wallGhost) fog.draw([this.wallGhost]);
    shape.clear();
    shape.fillStyle(0xffffff, 1);
    shape.beginPath();
    shape.moveTo(this.vision[0].x, this.vision[0].y);
    for (const point of this.vision) shape.lineTo(point.x, point.y);
    shape.closePath();
    shape.fillPath();
    // 가장자리를 반투명하게 한 겹 더 지워, 절반 해상도에서도 계단처럼 보이지 않게 한다
    for (const [width, alpha] of FOG_EDGE) {
      shape.lineStyle(width, 0xffffff, alpha);
      shape.strokePath();
    }
    this.revealFacingWalls(shape, eye!.floor, eye!.x, eye!.y, radius);
    fog.erase([shape]);
    fog.render();
  }

  private syncDoors(view: RoomView, floor: FloorId) {
    const open = new Set(view.doors.filter((d) => d.open).map((d) => d.id));
    const key = `${floor}|${[...open].filter((id) => id.startsWith(`door:${floor}:`)).sort().join(",")}`;
    if (key === this.doorKey) return;
    this.doorKey = key;
    this.sfx?.doors(floor, open, this.prediction.x, this.prediction.y);
    this.sightWalls = doorSightBlockers(floor, (id) => open.has(id));
    this.openDoors = open;
    this.visionKey = "";
    for (const rect of this.doors.values()) rect.destroy();
    this.doors.clear();
    for (const def of DOORS) {
      if (def.floor !== floor) continue;
      const isOpen = open.has(def.id);
      const r = isOpen ? def.open : def.closed;
      const tile = this.add.tileSprite(r.x, r.y, r.w, r.h, "door").setOrigin(0, 0).setDepth(1.2);
      if (isOpen) tile.setTint(0xfde68a);
      this.doors.set(def.id, tile);
    }
    this.drawDoorMarks(floor, open);
  }

  /**
   * 닫힌 문은 밝은 테두리와 손잡이로 벽과 구분하고,
   * 시야 밖 어둠에 남길 벽·문 윤곽(wallGhost)도 함께 다시 그린다.
   */
  private drawDoorMarks(floor: FloorId, open: Set<string>) {
    const marks = this.doorMarks;
    const ghost = this.wallGhost;
    if (!marks || !ghost) return;
    marks.clear();
    ghost.clear();
    ghost.fillStyle(0x64748b, 0.4);
    for (const wall of ZONES[floor].walls) ghost.fillRect(wall.x, wall.y, wall.w, wall.h);
    for (const def of DOORS) {
      if (def.floor !== floor) continue;
      if (open.has(def.id)) {
        const r = def.open;
        ghost.fillStyle(0xfbbf24, 0.3);
        ghost.fillRect(r.x, r.y, r.w, r.h);
        continue;
      }
      const r = def.closed;
      marks.lineStyle(3, 0xfbbf24, 0.95);
      marks.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      const horizontal = r.w >= r.h;
      const hx = horizontal ? r.x + r.w * 0.78 : r.x + r.w / 2;
      const hy = horizontal ? r.y + r.h / 2 : r.y + r.h * 0.78;
      marks.fillStyle(0xfde68a, 1);
      marks.fillCircle(hx, hy, 3.5);
      ghost.fillStyle(0xd97706, 0.55);
      ghost.fillRect(r.x, r.y, r.w, r.h);
      ghost.lineStyle(2, 0xfbbf24, 0.6);
      ghost.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    }
  }

  /**
   * 시야 다각형은 벽 면에서 멈추므로 벽 자체는 어둠에 덮인다.
   * 내 쪽을 향한 면이 보이는 벽·닫힌 문은 시야 반경 안 부분만 또렷하게 드러낸다.
   */
  private revealFacingWalls(shape: Phaser.GameObjects.Graphics, floor: FloorId, x: number, y: number, radius: number) {
    const vision = this.vision;
    if (!vision) return;
    const left = x - radius;
    const top = y - radius;
    const right = x + radius;
    const bottom = y + radius;
    for (const wall of [...ZONES[floor].walls, ...this.sightWalls]) {
      const cx = Math.min(Math.max(x, wall.x), wall.x + wall.w);
      const cy = Math.min(Math.max(y, wall.y), wall.y + wall.h);
      const d = Math.hypot(x - cx, y - cy);
      if (d > radius || d === 0) continue;
      // 벽 면 바로 앞(내 쪽으로 4px) 지점이 시야 안이면 그 면이 보이는 것이다.
      const px = cx + ((x - cx) / d) * 4;
      const py = cy + ((y - cy) / d) * 4;
      if (!pointInPolygon(vision, px, py)) continue;
      const rx = Math.max(wall.x, left);
      const ry = Math.max(wall.y, top);
      const rw = Math.min(wall.x + wall.w, right) - rx;
      const rh = Math.min(wall.y + wall.h, bottom) - ry;
      if (rw > 0 && rh > 0) shape.fillRect(rx, ry, rw, rh);
    }
  }

  /** 폭발로 그을린 방. 방금 터졌고 내가 그 방 안이나 가까이 있으면 화면이 흔들린다. */
  private syncScorches(view: RoomView, floor: FloorId, me: RoomView["players"][number] | undefined) {
    const fresh = this.scorchLayer?.sync(view.scorches, floor, serverNow()) ?? [];
    for (const room of fresh) this.fx?.onExplosion(room.x + room.w / 2, room.y + room.h / 2);
    if (!me) return;
    for (const room of fresh) {
      const dx = Math.max(room.x - me.x, 0, me.x - (room.x + room.w));
      const dy = Math.max(room.y - me.y, 0, me.y - (room.y + room.h));
      if (Math.hypot(dx, dy) < 500) this.cameras.main.shake(450, 0.012);
    }
  }

  /** 발자국: 걸은 방향으로 돌려 그리고, 오래될수록 흐려진다. 좌우 발 자리는 서버가 정해 보낸다. */
  private drawFootprints(message: FootprintMessage) {
    const gfx = this.footprintGfx;
    if (!gfx) return;
    gfx.clear();
    if (this.lastView?.phase !== "PLAYING" && this.lastView?.phase !== "DEDUCTION") return;
    // 피(빨강) · 흙(갈색) · 물(하늘색). 어두운 바닥·잔디에서도 보이게 크게, 테두리를 둘러 그린다
    const COLORS = [0xdc2626, 0xa0622d, 0x93c5fd] as const;
    const EDGES = [0x450a0a, 0x2b1606, 0x1e3a5f] as const;
    message.prints.forEach(([x, y, kind, angle, faded]) => {
      const alpha = (kind === 2 ? 0.6 : 0.9) * (1 - faded / 110);
      const rad = (angle * Math.PI) / 180;
      gfx.save();
      gfx.translateCanvas(x, y);
      gfx.rotateCanvas(rad);
      gfx.fillStyle(EDGES[kind], alpha * 0.7);
      gfx.fillEllipse(1, 0, 14, 8);
      gfx.fillEllipse(-7, 0, 6.5, 6.5);
      gfx.fillStyle(COLORS[kind], alpha);
      gfx.fillEllipse(1, 0, 12, 6.5);
      gfx.fillEllipse(-7, 0, 5, 5);
      gfx.restore();
    });
  }

  /** 폭탄 방: 빨간 테두리와 반투명 붉은 바닥이 깜빡이고, 방 위에 경고 글씨가 뜬다. */
  private syncBombRooms(view: RoomView, floor: FloorId) {
    const gfx = this.bombRoomGfx;
    if (!gfx) return;
    gfx.clear();
    const rooms = view.phase === "PLAYING" || view.phase === "DEDUCTION" ? view.bombRooms.filter((b) => b.floor === floor) : [];
    const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 160);
    for (const b of rooms) {
      gfx.fillStyle(0xff1f3d, 0.12 + 0.18 * pulse);
      gfx.fillRect(b.x, b.y, b.w, b.h);
      gfx.lineStyle(6, 0xff1f3d, 0.5 + 0.5 * pulse);
      gfx.strokeRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6);
    }
    while (this.bombRoomLabels.length > rooms.length) this.bombRoomLabels.pop()?.destroy();
    rooms.forEach((b, i) => {
      let label = this.bombRoomLabels[i];
      if (!label) {
        label = this.add.text(0, 0, "", { fontFamily: "sans-serif", fontSize: "22px", fontStyle: "bold", color: "#ffffff", backgroundColor: "#be123cdd", padding: { x: 8, y: 4 } }).setOrigin(0.5).setDepth(22);
        this.bombRoomLabels.push(label);
      }
      const left = b.detonateAt > 0 ? ` ${Math.max(0, Math.ceil((b.detonateAt - serverNow()) / 1000))}초` : "";
      label.setText(`⚠ 폭탄${left}`).setPosition(b.x + b.w / 2, b.y + b.h / 2).setAlpha(0.7 + 0.3 * pulse);
    });
  }

  /** 시야 다각형 안에 있는지. 시야 제한이 없으면 항상 true. */
  private canSee(x: number, y: number): boolean {
    return !this.vision || pointInPolygon(this.vision, x, y);
  }

  private syncProps(view: RoomView, floor: FloorId) {
    const seen = new Set<string>();
    for (const spot of view.farmSpots) {
      if (spot.floor !== floor) continue;
      const key = `farm:${spot.id}`;
      seen.add(key);
      // 파밍 지점은 가구 바로 앞의 작은 돋보기 표시 (가구 자체가 그려져 있다)
      const node = this.prop(key, spot.x, spot.y, "mark_search", spot.label);
      node.body.setTexture(spot.stock > 0 ? "mark_search" : "mark_empty").setScale(1);
      node.label.setText(spot.killerOnly ? `${spot.label} · 잠김 (${spot.stock})` : `${spot.label} (${spot.stock})`);
    }
    for (const bin of view.trashBins) {
      if (bin.floor !== floor) continue;
      const key = `bin:${bin.id}`;
      seen.add(key);
      const node = this.prop(key, bin.x, bin.y, "prop_trash", bin.label);
      node.label.setText(bin.itemsKnown ? `${bin.label} [${bin.items.length}]` : bin.label);
    }
    for (const [id, node] of this.props) {
      if (seen.has(id)) continue;
      node.body.destroy();
      node.label.destroy();
      this.props.delete(id);
    }
  }

  private syncCorpses(view: RoomView, floor: FloorId) {
    const seen = new Set<string>();
    for (const corpse of view.corpses) {
      // 처음 목록에 나타난 시체가 지금 눈앞에 있고 피웅덩이가 있으면 짧게 핏방울을 튀긴다
      if (!this.knownCorpses.has(corpse.id)) {
        this.knownCorpses.add(corpse.id);
        if (corpse.inSight && corpse.floor === floor && corpse.hasBloodPuddle && this.canSee(corpse.x, corpse.y)) {
          this.fx?.onFreshCorpse(corpse.x, corpse.y);
        }
      }
      if (!corpse.inSight || corpse.floor !== floor) continue;
      seen.add(corpse.id);
      let node = this.corpses.get(corpse.id);
      if (!node) {
        // 피웅덩이 이미지(96px)는 접촉 판정 반경 48px 과 같은 크기
        const puddle = corpse.hasBloodPuddle
          ? this.add.image(corpse.x, corpse.y, "blood").setDisplaySize(BLOOD_PUDDLE_RADIUS * 2, BLOOD_PUDDLE_RADIUS * 2).setDepth(3)
          : undefined;
        // 그 사람의 눕힌 모습 (플레이어는 옷을 그 사람 색으로)
        const victim = view.players.find((p) => p.sessionId === corpse.victimId);
        const look = corpse.isNpc
          ? npcLook({ name: corpse.name, gender: corpse.gender })
          : playerLook(view.players, corpse.victimId, victim?.gender ?? corpse.gender, victim?.ageBand ?? -1);
        const parts: Phaser.GameObjects.Image[] = [];
        // 눕힌 몸 아래 넓적한 그림자 (떠 보이지 않게)
        if (this.textures.exists("fx_softshadow")) parts.push(this.add.image(1, 9, "fx_softshadow").setDisplaySize(46, 14).setAlpha(0.8));
        parts.push(this.add.image(0, 2, "people_corpse", look.index).setTint(0xd9d4dc));
        if (look.cloth) parts.push(this.add.image(0, 2, "people_corpse_cloth", look.index).setTint(blendPale(hexColor(victim?.color ?? "#94a3b8"))));
        const body = this.add.container(corpse.x, corpse.y, parts).setDepth(4);
        const dropped = corpse.droppedWeapon && isItemId(corpse.droppedWeapon) ? `\n옆에 버려진 ${ITEMS[corpse.droppedWeapon].name}` : "";
        const label = makeLabel(this, corpse.x, corpse.y - 22, `${corpse.name} (시체)${dropped}`, "#fecaca", 13).setDepth(4);
        node = { puddle, body, label };
        this.corpses.set(corpse.id, node);
      } else if (!corpse.hasBloodPuddle && node.puddle) {
        node.puddle.destroy();
        node.puddle = undefined;
      }
      const seenNow = this.canSee(corpse.x, corpse.y);
      node.puddle?.setVisible(seenNow);
      node.body.setVisible(seenNow);
      node.label.setVisible(seenNow);
    }
    for (const [id, node] of this.corpses) {
      if (seen.has(id)) continue;
      node.puddle?.destroy();
      node.body.destroy();
      node.label.destroy();
      this.corpses.delete(id);
    }
  }

  private syncBombs(view: RoomView, floor: FloorId) {
    const seen = new Set<string>();
    for (const bomb of view.bombs) {
      if (!bomb.inSight || bomb.floor !== floor) continue;
      seen.add(bomb.id);
      let mark = this.bombs.get(bomb.id);
      if (!mark) {
        mark = this.add.image(bomb.x, bomb.y, "prop_timebomb").setDepth(3);
        this.bombs.set(bomb.id, mark);
      }
      mark.setVisible(this.canSee(bomb.x, bomb.y));
    }
    // 원격폭탄은 서버가 설치자 본인에게만 위치를 알려준다.
    const mine = this.myBomb;
    if (mine && mine.floor === floor) {
      const key = "my-remote-bomb";
      seen.add(key);
      let mark = this.bombs.get(key);
      if (!mark) {
        mark = this.add.image(mine.x, mine.y, "prop_remotebomb").setDepth(3);
        this.bombs.set(key, mark);
      }
      mark.setPosition(mine.x, mine.y);
    }
    for (const [id, mark] of this.bombs) {
      if (seen.has(id)) continue;
      mark.destroy();
      this.bombs.delete(id);
    }
  }

  private syncActors(view: RoomView, floor: FloorId) {
    const seen = new Set<string>();
    const viewerAlive = view.players.find((p) => p.sessionId === this.sessionId)?.isAlive !== false;
    for (const player of view.players) {
      if (!player.inSight || player.floor !== floor) continue;
      const mine = player.sessionId === this.sessionId;
      // 살아 있는 사람에게는 유령과 시야 밖 플레이어를 보여주지 않는다.
      // 감시카메라로 보는 중이면 내 몸도 카메라에 잡힐 때만 보인다.
      if (mine && this.cams?.viewing && !this.canSee(player.x, player.y)) continue;
      if (!mine && ((viewerAlive && !player.isAlive) || !this.canSee(player.x, player.y))) continue;
      seen.add(player.sessionId);
      const actor = this.actor(player.sessionId, player.x, player.y, hexColor(player.color), player.nickname, mine ? null : {
        type: "player",
        id: player.sessionId,
        name: player.characterName || player.nickname,
      });
      actor.setPredicted(mine);
      // 벽에 붙어 서도 내 캐릭터가 어둠에 잘리지 않게 어둠(깊이 20) 위에 그린다.
      if (mine) actor.setDepth(21);
      if (mine) actor.place(this.prediction.x, this.prediction.y);
      else {
        actor.setTarget(player.x, player.y);
        this.sfx?.steps(player.sessionId, player.x, player.y, this.prediction.x, this.prediction.y, !player.isAlive, player.sprinting);
      }
      actor.setClothColor(hexColor(player.color));
      actor.setLook(playerLook(view.players, player.sessionId, player.gender, player.ageBand));
      actor.setBloody(player.isAlive && (mine ? player.hasBlood : player.bloody));
      actor.setStunned(player.isAlive && (player.stunned || (mine && performance.now() < this.frozenUntil)));
      actor.setAlpha(!player.isAlive ? 0.45 : mine && this.stealthUntil > serverNow() ? 0.5 : 1);
      actor.setMine(mine);
      actor.setSelected(this.selected?.type === "player" && this.selected.id === player.sessionId);
      const caption = player.profileReady ? `${player.nickname}\n${player.characterName}` : player.nickname;
      actor.setText(`${caption}${player.isAlive ? "" : "\n(유령)"}${player.connected ? "" : "\n(연결 끊김)"}`);
      if (!this.cams?.viewing && (this.spectateId ? player.sessionId === this.spectateId : mine)) this.follow(actor.container);
    }
    for (const npc of view.npcs) {
      if (!npc.inSight || npc.floor !== floor || !npc.isAlive || !this.canSee(npc.x, npc.y)) continue;
      const key = `npc:${npc.id}`;
      seen.add(key);
      const actor = this.actor(key, npc.x, npc.y, npc.patrol ? PATROL_CLOTH : NPC_CLOTH, npc.name, {
        type: "npc",
        id: npc.id,
        name: npc.name,
      });
      actor.setLook(npcLook(npc));
      actor.setTarget(npc.x, npc.y);
      this.sfx?.steps(key, npc.x, npc.y, this.prediction.x, this.prediction.y, false);
      actor.setSelected(this.selected?.type === "npc" && this.selected.id === npc.id);
      actor.setText(npc.name);
    }
    this.sfx?.forget(seen);
    for (const [id, actor] of this.actors) {
      if (seen.has(id)) continue;
      if (this.followed === actor.container) this.followed = undefined;
      actor.destroy();
      this.actors.delete(id);
    }
    if (this.selected) {
      const key = this.selected.type === "npc" ? `npc:${this.selected.id}` : this.selected.id;
      const stillAlive = seen.has(key) && (this.selected.type === "npc"
        ? view.npcs.some((n) => n.id === this.selected?.id && n.isAlive && n.floor === floor)
        : view.players.some((p) => p.sessionId === this.selected?.id && p.isAlive && p.floor === floor));
      if (!stillAlive) {
        this.selected = null;
        eventBus.emit("selected", null);
      }
    }
  }

  private syncNearby(view: RoomView, me: RoomView["players"][number] | undefined, walls: Wall[]) {
    const next = me ? findClosestInteractable(view, me, walls, this.cams?.mine ?? [], this.isKiller) : null;
    const key = next
      ? next.type === "portal"
        ? `p:${next.portal.id}`
        : next.type === "farm"
          ? `f:${next.spotId}:${next.stock}`
          : next.type === "trash"
            ? `t:${next.binId}`
            : next.type === "landmark"
                ? `l:${next.kind}:${next.label}`
                : next.type === "furniture"
                  ? `u:${next.furnitureId}`
                  : next.type === "camera"
                    ? `m:${next.cameraId}`
                  : next.type === "npc"
                    ? `n:${next.npcId}`
                    : `c:${next.corpseId}`
      : "";
    if (key === this.lastNearbyKey) return;
    this.lastNearbyKey = key;
    eventBus.emit("nearby", next);
  }

  private prop(id: string, x: number, y: number, texture: string, name: string): PropNode {
    const existing = this.props.get(id);
    if (existing) return existing;
    const body = this.add.image(x, y, texture).setScale(1.25).setDepth(2);
    const label = makeLabel(this, x, y - 24, name, "#cbd5e1", 13);
    const node = { body, label };
    this.props.set(id, node);
    return node;
  }

  private actor(id: string, x: number, y: number, color: number, name: string, selectable: SelectedActor | null): ActorSprite {
    const existing = this.actors.get(id);
    if (existing) return existing;
    const actor = new ActorSprite(this, x, y, color, name, selectable
      ? () => {
          this.selected = selectable;
          eventBus.emit("selected", selectable);
        }
      : undefined);
    this.actors.set(id, actor);
    return actor;
  }

  private follow(target: Phaser.GameObjects.Container) {
    if (this.followed === target) return;
    this.followed = target;
    this.cameras.main.startFollow(target, true, 0.16, 0.16);
    this.fitZoom();
  }
}

function findClosestInteractable(view: RoomView, me: RoomView["players"][number], walls: Wall[], cameras: MyCamera[], isKiller = false): NearbyTarget | null {
  let bestDist = Number.POSITIVE_INFINITY;
  let best: NearbyTarget | null = null;

  const portal = nearestPortal(me.floor, me.x, me.y);
  if (portal) {
    bestDist = Math.hypot(portal.x - me.x, portal.y - me.y);
    best = {
      type: "portal",
      portal: { id: portal.id, kind: portal.kind, label: portal.label, floor: portal.floor },
      label: portal.label,
    };
  }
  for (const spot of view.farmSpots) {
    if (spot.floor !== me.floor || !hasLineOfSight(me.floor, me.x, me.y, spot.x, spot.y, walls)) continue;
    const d = Math.hypot(spot.x - me.x, spot.y - me.y);
    if (d <= INTERACT_RADIUS && d < bestDist) {
      bestDist = d;
      best = { type: "farm", spotId: spot.id, label: `${spot.label} (${spot.stock})`, stock: spot.stock };
    }
  }
  for (const bin of view.trashBins) {
    if (bin.floor !== me.floor || !hasLineOfSight(me.floor, me.x, me.y, bin.x, bin.y, walls)) continue;
    const d = Math.hypot(bin.x - me.x, bin.y - me.y);
    if (d <= INTERACT_RADIUS && d < bestDist) {
      bestDist = d;
      best = { type: "trash", binId: bin.id, label: bin.label };
    }
  }
  for (const corpse of view.corpses) {
    if (!corpse.inSight || corpse.floor !== me.floor || !hasLineOfSight(me.floor, me.x, me.y, corpse.x, corpse.y, walls)) continue;
    const d = Math.hypot(corpse.x - me.x, corpse.y - me.y);
    if (d <= INVESTIGATE_RADIUS && d < bestDist) {
      bestDist = d;
      best = { type: "corpse", corpseId: corpse.id, label: `${corpse.name} 시체 확인`, hasBloodPuddle: corpse.hasBloodPuddle };
    }
  }
  if (me.isAlive) {
    for (const camera of cameras) {
      if (camera.floor !== me.floor || !hasLineOfSight(me.floor, me.x, me.y, camera.x, camera.y, walls)) continue;
      const d = Math.hypot(camera.x - me.x, camera.y - me.y);
      if (d <= INTERACT_RADIUS && d < bestDist) {
        bestDist = d;
        best = { type: "camera", cameraId: camera.id, label: "감시카메라 회수" };
      }
    }
    for (const mark of LANDMARKS) {
      if (mark.floor !== me.floor) continue;
      const d = Math.hypot(mark.x - me.x, mark.y - me.y);
      if (d <= INTERACT_RADIUS && d < bestDist) {
        bestDist = d;
        const blackout = view.blackout;
        const label = mark.kind === "laundry"
          ? "세탁기 · 피·흙·먼지 세탁"
          : mark.kind === "fuse"
            ? (blackout ? "배전반 퓨즈 올리기 (전기 복구)" : !isKiller && view.iceMeltsAt > 0 ? "퓨즈 위 얼음 치우기" : !isKiller ? "배전반 퓨즈 (정상)" : "배전반 퓨즈 내리기")
            : mark.kind === "breaker"
              ? (blackout ? "차단기 올리기 (전기 복구)" : "차단기 (정상)")
              : mark.kind === "sink"
                ? `${mark.label} · 피·흙·먼지 씻기`
                : mark.kind === "cctv"
                  ? `${mark.label} 보기 (복도·계단 실시간)`
                : "추리대 · 추리 소집";
        best = { type: "landmark", kind: mark.kind, label };
      }
    }
    // NPC에게 말 걸기: 최근에 지나간 사람을 알려준다. 파밍·시설·시체가 근처에 있으면 그쪽이 먼저.
    if (!best) for (const npc of view.npcs) {
      if (!npc.isAlive || !npc.inSight || npc.floor !== me.floor) continue;
      const d = Math.hypot(npc.x - me.x, npc.y - me.y);
      if (d <= INTERACT_RADIUS + 24 && d < bestDist) {
        bestDist = d;
        best = { type: "npc", npcId: npc.id, label: `${npc.name}에게 말 걸기 (최근 ${npc.patrol ? "지나간" : "이 앞을 지나간"} 사람)` };
      }
    }
    // 가구 살펴보기: 가장자리까지 거리로 잰다. 파밍·시설·문이 더 가까우면 그쪽이 먼저.
    for (const item of FURNITURE) {
      if (item.floor !== me.floor || !item.label || item.lines.length === 0) continue;
      const d = distanceToFurniture(item, me.x, me.y) + FURNITURE_BIAS;
      if (d <= INTERACT_RADIUS && d < bestDist && hasLineOfSight(me.floor, me.x, me.y, item.x, item.y, walls)) {
        bestDist = d;
        best = { type: "furniture", furnitureId: item.id, label: `${item.label} 살펴보기` };
      }
    }
  }
  return best;
}

/** 시체 옷 색: 플레이어 색을 조금 탁하게 */
function blendPale(color: number): number {
  const r = (color >> 16) & 255;
  const g = (color >> 8) & 255;
  const b = color & 255;
  const mix = (v: number) => Math.round(v * 0.78 + 40);
  return (mix(r) << 16) | (mix(g) << 8) | mix(b);
}

function hexColor(value: string): number {
  const parsed = Number.parseInt(value.replace("#", ""), 16);
  return Number.isFinite(parsed) ? parsed : 0x38bdf8;
}
