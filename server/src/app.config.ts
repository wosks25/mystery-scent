import config from "@colyseus/tools";
import cors from "cors";
import express from "express";
import { GameRoom } from "./rooms/GameRoom";
import { TutorialRoom } from "./rooms/TutorialRoom";
import { exchangeDiscordCode } from "./discordAuth";

/**
 * Colyseus Cloud 와 로컬 개발 공용 서버 설정.
 * Colyseus Cloud 는 @colyseus/tools 의 listen(app) 으로 시작하는 구조를 요구한다.
 */
export default config({
  initializeGameServer: (gameServer) => {
    gameServer.define("game", GameRoom).filterBy(["code"]);
    gameServer.define("tutorial", TutorialRoom).filterBy(["code"]);
  },
  initializeExpress: (app) => {
    app.use(cors());
    app.use(express.json());
    app.get("/health", (_req, res) => {
      res.json({ ok: true });
    });
    // 디스코드 액티비티: 클라이언트가 받은 OAuth code 를 access_token 으로 교환 (시크릿은 서버에만)
    app.post("/api/discord/token", async (req, res) => {
      const result = await exchangeDiscordCode(req.body?.code);
      res.status(result.status).json(result.body);
    });
  },
});
