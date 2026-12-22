# 내 PC 서버로 하기 (예비 서버)

기본 서버(Render, 싱가포르)가 느리거나 잠들어 있을 때, 방장 PC를 게임 서버로 쓴다.
같은 게임 사이트(https://mystery-scent.wosks25.workers.dev)를 그대로 쓰고, 접속할 서버 주소만 바꾼다.

## 처음 한 번 준비

1. Node.js LTS 설치: https://nodejs.org
2. cloudflared 설치 (명령 프롬프트에서):
   ```
   winget install --id Cloudflare.cloudflared
   ```
   계정이나 로그인은 필요 없다. 임시 주소(trycloudflare)는 무료다.

## 할 때마다

1. `C:\Mystery Game Scent\tools\local-server.bat` 더블클릭.
2. 창이 두 개 뜬다. "추리게임 서버" 창은 닫지 않는다.
3. 원래 창에 `https://어쩌구.trycloudflare.com` 주소가 나온다. 매번 바뀐다.
4. 친구들에게 이렇게 보낸다:
   ```
   https://mystery-scent.wosks25.workers.dev/?server=https://어쩌구.trycloudflare.com
   ```
   또는 게임 첫 화면 **접속 서버** 칸에 그 주소를 넣고 **적용**.
5. 모두 같은 서버에 있어야 같은 방에 들어갈 수 있다. 방 코드는 그다음에 평소처럼.

## 기본 서버로 돌아가기

첫 화면 **접속 서버** → **기본 서버로 돌아가기**, 또는 링크 끝에 `?server=default`.
고른 서버는 그 브라우저에 기억되므로, 다음 판에 Render 로 돌아갈 때 꼭 이렇게 바꾼다.

## 참고

- 방장 PC가 꺼지거나 잠자기에 들어가면 게임이 끊긴다. 전원 설정에서 잠자기를 꺼 둔다.
- 방장 PC의 인터넷 업로드가 느리면 오히려 더 느릴 수 있다. 유선 연결 추천.
- 디스코드 액티비티 안에서는 이 기능을 쓰지 않는다 (디스코드 쪽 서버 설정을 따른다).
