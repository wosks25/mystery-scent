import type { TutorialRole } from "@mystery/shared";
import type { Client } from "colyseus";
import { advanceTutorial, beginTutorial, guideMessage, stepTutorial, type TutorialRun, type TutorialWorld } from "../systems/TutorialSystem";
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

  /** 끝난 뒤에는 화면의 완료 창에서 고른다. 로비로 돌아가지 않는다. */
  protected backToLobby() {}
}
