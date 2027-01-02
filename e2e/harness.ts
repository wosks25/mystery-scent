import { fileURLToPath } from "node:url";
import { Server, matchMaker } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import type { FloorId, ItemId } from "@mystery/shared";
import { chromium, type Browser, type Page } from "playwright-core";
import { createServer, type ViteDevServer } from "vite";
import type { GameProbe } from "../client/src/bridge/gameProbe";
import { GameRoom } from "../server/src/rooms/GameRoom";
import { TutorialRoom } from "../server/src/rooms/TutorialRoom";
import { makeSlot } from "../server/src/systems/ItemSystem";

/**
 * 자동 플레이 시험 준비물: 게임 서버·화면 서버·브라우저를 이 프로세스 안에 띄운다.
 * 상황 만들기(자리·가방)는 이 프로세스의 방 객체를 직접 고쳐서 한다. 게임 서버에 시험용 명령을 두지 않기 위해서다.
 */
const GAME_PORT = 21000 + Math.floor(Math.random() * 10000);
const WEB_PORT = GAME_PORT + 10000;
const WEB = `http://127.0.0.1:${WEB_PORT}/`;

let game: Server;
let web: ViteDevServer;
let browser: Browser;

/** 이미 있는 브라우저를 쓴다: Playwright 용 크로미움 → PC의 크롬 → 엣지 */
async function openBrowser(): Promise<Browser> {
  const errors: string[] = [];
  for (const channel of [undefined, "chrome", "msedge"]) {
    try {
      return await chromium.launch(channel ? { channel } : {});
    } catch (error) {
      errors.push(String(error).split("\n")[0]!);
    }
  }
  throw new Error(`크롬이나 엣지를 찾지 못했습니다.\n${errors.join("\n")}`);
}

export async function startAll(): Promise<void> {
  game = new Server({ transport: new WebSocketTransport({}), greet: false });
  game.define("game", GameRoom).filterBy(["code"]);
  game.define("tutorial", TutorialRoom).filterBy(["code"]);
  await game.listen(GAME_PORT);
  process.env.VITE_SERVER_URL = `http://127.0.0.1:${GAME_PORT}`;
  web = await createServer({
    root: fileURLToPath(new URL("../client", import.meta.url)),
    // 켜 둔 개발 서버(npm run dev)와 캐시가 섞이지 않게 따로 둔다
    cacheDir: fileURLToPath(new URL("../node_modules/.vite-e2e", import.meta.url)),
    logLevel: "error",
    server: { port: WEB_PORT, strictPort: true, hmr: false },
  });
  await web.listen();
  browser = await openBrowser();
}

export async function stopAll(): Promise<void> {
  await browser?.close();
  await web?.close();
  await game?.gracefullyShutdown(false);
}

export class Tester {
  readonly errors: string[] = [];
  private offline = false;
  private cut: () => void = () => undefined;

  private constructor(readonly name: string, readonly page: Page) {}

  static async open(name: string, options: { phone?: boolean; clockAheadMs?: number } = {}): Promise<Tester> {
    const context = await browser.newContext(options.phone
      ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }
      : { viewport: { width: 1100, height: 650 } });
    await context.addInitScript(([nickname, ahead]) => {
      localStorage.setItem("mystery-scent:nickname", String(nickname));
      localStorage.setItem("mystery-scent:graphics", "low");
      if (ahead) {
        const real = Date.now.bind(Date);
        Date.now = () => real() + Number(ahead);
      }
    }, [name, options.clockAheadMs ?? 0] as const);
    const page = await context.newPage();
    const tester = new Tester(name, page);
    page.on("pageerror", (error) => tester.errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") tester.errors.push(message.text());
    });
    await page.routeWebSocket(new RegExp(`:${GAME_PORT}/`), (socket) => {
      if (tester.offline) {
        void socket.close({ code: 4010 });
        return;
      }
      const server = socket.connectToServer();
      tester.cut = () => {
        void socket.close({ code: 4010 });
        void server.close({ code: 4010 });
      };
    });
    return tester;
  }

  goto(query = ""): Promise<unknown> {
    return this.page.goto(WEB + query);
  }

  /** 이 브라우저가 지금 알고 있는 게임 상태 */
  state(): Promise<GameProbe> {
    return this.page.evaluate(() => window.__gameState!());
  }

  /** 상태가 조건을 만족할 때까지 기다린다 */
  async until(label: string, check: (state: GameProbe) => boolean, ms = 10_000): Promise<GameProbe> {
    const end = Date.now() + ms;
    for (;;) {
      const state = await this.page.evaluate(() => window.__gameState?.()).catch(() => undefined);
      if (state && check(state)) return state;
      if (Date.now() > end) throw new Error(`시간 초과 (${this.name}): ${label}`);
      await this.page.waitForTimeout(50);
    }
  }

  async sees(text: string | RegExp, ms = 6000): Promise<void> {
    await this.page.getByText(text).filter({ visible: true }).first().waitFor({ timeout: ms });
  }

  async press(key: string): Promise<void> {
    // 버튼에 초점이 남아 있으면 Space 가 그 버튼을 누른다
    await this.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await this.page.keyboard.press(key);
  }

  /** 인터넷이 끊긴 것처럼 만든다. online() 을 부를 때까지 다시 연결되지 않는다. */
  goOffline(): void {
    this.offline = true;
    this.cut();
  }

  goOnline(): void {
    this.offline = false;
  }

  close(): Promise<void> {
    return this.page.context().close();
  }
}

export interface Match {
  testers: Tester[];
  room: GameRoom;
  killer: Tester;
  citizens: Tester[];
  /** 서버에서 자리를 옮긴다 */
  place(tester: Tester, floor: FloorId, x: number, y: number): Promise<void>;
  /** 가방을 이 아이템들로 바꾼다 */
  setBag(tester: Tester, items: ItemId[]): Promise<void>;
  end(): Promise<void>;
}

/** 화면에서 방을 만들고 코드로 참가해 게임을 시작하고, 역할이 통보될 때까지 기다린다 */
export async function startMatch(testers: Tester[]): Promise<Match> {
  const [host, ...guests] = testers as [Tester, ...Tester[]];
  await host.goto();
  await host.page.getByRole("button", { name: "방 만들기" }).click();
  const code = (await host.until("방 만들기", (s) => Boolean(s.me && s.room?.roomCode))).room!.roomCode;
  await Promise.all(guests.map(async (guest) => {
    await guest.goto(`?join=${code}`);
    await guest.until("참가", (s) => Boolean(s.me));
  }));
  await host.until("모두 입장", (s) => s.room?.players.length === testers.length);
  await host.page.locator("button", { hasText: "시작" }).last().click();
  const roles = await Promise.all(testers.map((t) => t.until("역할 통보", (s) => s.isKiller !== null, 15_000)));

  const listed = await matchMaker.query({ name: "game" });
  const room = listed.map((r) => matchMaker.getLocalRoomById(r.roomId) as unknown as GameRoom).find((r) => r?.state.roomCode === code);
  if (!room) throw new Error("방을 찾지 못했습니다.");
  const ids = new Map(testers.map((t, i) => [t, roles[i]!.sessionId]));
  const playerOf = (t: Tester) => room.state.players.get(ids.get(t)!)!;

  return {
    testers,
    room,
    killer: testers.find((_, i) => roles[i]!.isKiller)!,
    citizens: testers.filter((_, i) => !roles[i]!.isKiller),
    async place(tester, floor, x, y) {
      const player = playerOf(tester);
      Object.assign(player, { floor, x, y, warp: player.warp + 1 });
      await tester.until("자리 이동", (s) => s.me?.floor === floor && Math.hypot(s.me.x - x, s.me.y - y) < 4);
    },
    async setBag(tester, items) {
      const bag = playerOf(tester).inventory;
      bag.clear();
      for (const id of items) bag.push(makeSlot(id));
      await tester.until("가방", (s) => s.me?.inventory.map((slot) => slot.itemId).join() === items.join());
    },
    async end() {
      await Promise.all(testers.map((t) => t.close()));
    },
  };
}

/** 메인 화면의 튜토리얼 버튼을 눌러 혼자 하는 연습방에 들어간다 */
export async function startTutorial(tester: Tester, role: "생존자" | "살인마") {
  await tester.goto();
  // 이름 일부만 맞추면 패치노트 제목("…살인마…")도 잡히므로 버튼 글자 전체로 찾는다
  await tester.page.getByRole("button", { name: new RegExp(`^\\S+ ${role}( ✓)?$`) }).click();
  const code = (await tester.until("연습방", (s) => s.room?.phase === "PLAYING" && s.isKiller !== null)).room!.roomCode;
  const listed = await matchMaker.query({ name: "tutorial" });
  const room = listed.map((r) => matchMaker.getLocalRoomById(r.roomId) as unknown as TutorialRoom).find((r) => r?.state.roomCode === code)!;
  const id = (await tester.state()).sessionId;
  return {
    room,
    /** 먼 길은 서버에서 자리를 옮겨 줄인다 */
    async place(floor: FloorId, x: number, y: number): Promise<void> {
      const player = room.state.players.get(id)!;
      Object.assign(player, { floor, x, y, warp: player.warp + 1 });
      await tester.until("자리 이동", (s) => s.me?.floor === floor && Math.hypot(s.me.x - x, s.me.y - y) < 4);
    },
  };
}
