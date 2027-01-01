import { ITEMS, isItemId, type TutorialRole } from "@mystery/shared";
import type { Client } from "colyseus";
import { advanceTutorial, beginTutorial, currentStep, guideMessage, stepTutorial, type TutorialRun, type TutorialWorld } from "../systems/TutorialSystem";
import type { PlayerState } from "../schema/GameState";
import { GameRoom, type JoinOptions } from "./GameRoom";

/** 혼자 하는 연습방. 규칙은 GameRoom 그대로이고 상황과 단계만 TutorialSystem 이 정한다. */
export class TutorialRoom extends GameRoom {
  maxClients = 1;
  private role: TutorialRole = "citizen";
  private run?: TutorialRun;
  private world?: TutorialWorld;

  onCreate(options: JoinOptions & { role?: unknown }) {
    super.onCreate(options);
    this.role = options.role === "killer" ? "killer" : "citizen";
    this.on("tutorialSkip", () => {
      if (this.run && this.world) advanceTutorial(this.run, this.world, Date.now());
    });
  }

  onReconnect(client: Client) {
    super.onReconnect(client);
    if (this.run && this.world) client.send("tutorial", guideMessage(this.run, this.world));
  }

  /** 화면이 메시지를 받을 준비가 되면 보내는 "start" 로 시작한다 */
  protected handleStart(client: Client) {
    const me = this.state.players.get(client.sessionId);
    if (!me || this.run) return;
    this.resetWorld();
    // 연습 상대에게 역할이 넘어가지 않게 막는다
    this.forfeitUsed = true;
    this.world = {
      ctx: this.ctx,
      me,
      said: [],
      witnessLog: this.witnessLog,
      spotQueues: this.spotQueues,
      cctvWatchers: this.cctvWatchers,
      radarWatchers: this.radarWatchers,
      send: (type, payload) => this.sockets.get(me.sessionId)?.send(type, payload),
      sound: (alert) => this.broadcastSound(alert),
    };
    this.run = beginTutorial(this.world, this.role, Date.now());
  }

  protected tick(dt: number, now: number) {
    super.tick(dt, now);
    if (this.run && this.world) stepTutorial(this.run, this.world, now);
  }

  protected acted(text: string) {
    this.world?.said.push(text);
  }

  /** 순서가 어긋나면 더 진행할 수 없게 되는 행동을 막는다 */
  protected refuse(action: "useItem" | "callDeduction", player: PlayerState, msg: Record<string, unknown> | undefined): string | null {
    if (!this.run) return null;
    if (action === "callDeduction") {
      if (currentStep(this.run) === "call") return null;
      return this.role === "citizen" ? "아직 추리할 때가 아니에요. 왼쪽 위 목표를 먼저 해 보세요." : "이 연습에서는 추리를 하지 않아요. 왼쪽 위 목표를 해 보세요.";
    }
    const itemId = player.inventory.find((slot) => slot.uid === msg?.slotUid)?.itemId;
    const weapon = itemId !== undefined && isItemId(itemId) && ITEMS[itemId].category === "MURDER_WEAPON";
    return weapon && msg?.targetType === "player" ? "연습 상대는 살해할 수 없어요. 노란 표시가 있는 사람을 노리세요." : null;
  }

  /** 끝난 뒤에는 화면의 완료 창에서 고른다. 로비로 돌아가지 않는다. */
  protected backToLobby() {}
}
