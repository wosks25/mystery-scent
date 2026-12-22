@echo off
chcp 65001 >nul
rem 내 PC를 게임 서버로 씁니다. Render 서버가 느릴 때 예비용.
rem 1) 게임 서버를 켜고  2) Cloudflare 임시 터널로 바깥에서 접속할 수 있는 https 주소를 만듭니다.
cd /d "%~dp0.."

where node >nul 2>nul
if errorlevel 1 (
  echo [!] Node.js 가 없습니다. https://nodejs.org 에서 LTS 버전을 설치한 뒤 다시 실행하세요.
  pause
  exit /b 1
)
where cloudflared >nul 2>nul
if errorlevel 1 (
  echo [!] cloudflared 가 없습니다. 아래 명령을 한 번 실행해 설치한 뒤 이 창을 닫고 다시 실행하세요.
  echo     winget install --id Cloudflare.cloudflared
  pause
  exit /b 1
)

if not exist node_modules (
  echo 처음 실행: 필요한 파일을 설치합니다...
  call npm install
)

echo 게임 서버를 새 창에서 켭니다 (그 창은 닫지 마세요).
start "추리게임 서버" cmd /k "npm start"
timeout /t 6 /nobreak >nul

echo.
echo 잠시 뒤 아래에 https://....trycloudflare.com 주소가 나옵니다.
echo 친구들에게 이 링크를 보내세요:
echo     https://mystery-scent.wosks25.workers.dev/?server=나온주소
echo 끝내려면 이 창과 서버 창을 닫으면 됩니다.
echo.
cloudflared tunnel --url http://localhost:2567
