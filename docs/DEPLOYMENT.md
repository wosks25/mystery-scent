# 배포 안내 (DEPLOYMENT.md)

## 현재 배포 (2026-12-21, 모두 무료)
| 구분 | 서비스 | 주소 |
| --- | --- | --- |
| 게임 화면(클라이언트) | Cloudflare Workers (정적 파일) | https://mystery-scent.wosks25.workers.dev |
| 게임 서버 | Render 무료 Web Service (Singapore) | https://mystery-scent.onrender.com (`/health` → `{"ok":true}`) |
| 코드 저장소 | GitHub (공개 — 2026-12-31 확인) | wosks25/mystery-scent |

**업데이트 방법:** 코드 수정 → `npm test` 와 `npm run typecheck` 통과 확인 → `git add .` → `git commit -m "내용"` → `git push`. GitHub 에 올라가면 Render(서버)와 Cloudflare(화면)가 각각 자동으로 다시 배포합니다.

### Render (서버) 설정값
- Root Directory: 비움 / Build Command: `npm install` / Start Command: `npm start` / Instance: Free
- 환경변수 `NODE_VERSION=22` (루트 `.nvmrc` 도 22)
- 무료 플랜은 15분 동안 접속·메시지가 없으면 잠들고, 다음 접속 때 깨어나는 데 약 50초 걸림. 게임 중(웹소켓 메시지가 오가는 동안)에는 잠들지 않음.
- 서버가 다시 배포되면 진행 중인 방은 사라진다(방은 메모리에만 있음). 30초 재접속 유예도 서버 재시작에는 통하지 않으므로 게임이 없을 때 올린다.
- 서버 주소가 바뀌면 `client/src/net/endpoint.ts` 의 `DEPLOYED_SERVER_URL` 도 바꿔야 함.

### Cloudflare (화면) 설정값
- Workers 프로젝트 `mystery-scent`, Git 연결, 빌드 명령 `npm run build`, 배포 명령 `npx wrangler deploy`(기본값)
- 루트의 `wrangler.jsonc` 가 `client/dist` 만 올리도록 지정 (이 파일이 없으면 "root of a workspace" 오류로 배포 실패)
- 환경변수 불필요: 배포 빌드는 `endpoint.ts` 의 Render 주소를 기본으로 사용

---

## (참고) 다른 배포 방법
아래는 처음 계획했던 Colyseus Cloud(유료, 월 18달러~) / Cloudflare Pages 방식입니다.

## 1. 서버 → Colyseus Cloud
1. 저장소를 GitHub 에 올립니다 (`node_modules`, `.env` 는 올리지 않음 — `.gitignore` 에 포함).
2. https://cloud.colyseus.io 에서 애플리케이션 생성 (유료, 무료 플랜 없음).
3. Build settings → **Root Directory: `/`** (npm workspaces 라 루트에서 설치해야 `@mystery/shared` 가 연결됨).
4. 루트의 `ecosystem.config.cjs` 가 `server/src/index.ts` 를 tsx 로 실행합니다. 프로세스는 1개로 고정(방 코드가 메모리에 있음).
5. 배포: `npx @colyseus/cloud deploy` 또는 대시보드의 GitHub 연결(푸시할 때마다 자동 배포).
6. 확인: `https://<앱>.colyseus.cloud/health` → `{"ok":true}`
7. (디스코드 사용 시) 환경변수 `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` 등록.

> 직접 서버(VPS)에 올릴 때도 같습니다: `npm install && npx pm2 start ecosystem.config.cjs --env production`, 앞단에 HTTPS 리버스 프록시(웹소켓 업그레이드 허용).

## 2. 클라이언트 → Cloudflare Pages
1. Cloudflare 대시보드 → Workers & Pages → Pages → Git 저장소 연결
2. 빌드 설정
   - Build command: `npm run build`
   - Build output directory: `client/dist`
   - Root directory: `/`
3. 환경변수
   - `VITE_SERVER_URL` = `https://<앱>.colyseus.cloud` (1번에서 만든 서버 주소, 끝에 `/` 없이)
   - `VITE_DISCORD_CLIENT_ID` = (디스코드 사용 시) 애플리케이션 ID
4. 배포된 `https://<프로젝트>.pages.dev` 로 접속해 방 만들기 → 다른 기기에서 코드로 참가.

## 3. 디스코드 액티비티 (선택)
1. https://discord.com/developers/applications → 새 애플리케이션
2. **OAuth2**: Client ID / Client Secret 확인, Redirects 에 `https://127.0.0.1` 하나 추가(필수 입력이지만 SDK가 자동 처리)
3. **Activities → URL Mappings**
   | Prefix | Target |
   | --- | --- |
   | `/` | `<프로젝트>.pages.dev` (클라이언트) |
   | `/colyseus` | `<앱>.colyseus.cloud` (서버) |
4. **Activities → Settings**: Activities 활성화, 지원 플랫폼(웹·데스크톱·모바일) 선택
5. 환경변수 등록: 서버(Colyseus Cloud)에 `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` / 클라이언트(Cloudflare Pages)에 `VITE_DISCORD_CLIENT_ID` → 클라이언트 재배포
6. 디스코드 음성 채널 → 활동(로켓 아이콘) → 앱 실행
   - 디스코드 안에서는 자동으로 로그인하고, **같은 음성 채널 사람끼리 같은 방**(채널 인스턴스로 만든 4자리 코드)에 입장합니다.
   - 서버 주소는 자동으로 디스코드 프록시 경로(`/.proxy/colyseus`)를 사용합니다.

## 동작 방식 메모
- `client/src/net/endpoint.ts`: 디스코드 안이면 `/.proxy/colyseus`, 아니면 `VITE_SERVER_URL`, 없으면 `http://127.0.0.1:2567`
- `server/src/app.config.ts`: `/health`, `POST /api/discord/token` (OAuth code → access_token, 시크릿은 서버에만)
- 서버 권위 시야(`server/src/systems/VisionSystem.ts`): 시야 밖 위치·다른 사람 가방은 네트워크로 전송하지 않음
