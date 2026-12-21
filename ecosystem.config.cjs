// Colyseus Cloud / PM2 실행 설정
// 서버는 TypeScript 를 tsx 로 바로 실행한다 (shared 패키지도 .ts 소스 그대로 사용).
module.exports = {
  apps: [
    {
      name: "mystery-scent",
      script: "server/src/index.ts",
      interpreter: "node",
      interpreter_args: "--import tsx",
      // 방 코드 예약(roomCodes.ts)이 프로세스 메모리에 있으므로 1개 프로세스로 실행한다.
      // 여러 프로세스로 늘리려면 Redis presence/driver 도입이 먼저 필요하다.
      instances: 1,
      exec_mode: "fork",
      time: true,
      watch: false,
      env_production: {
        NODE_ENV: "production",
      },
    },
  ],
};
