import Phaser from "phaser";
import { MainScene } from "./MainScene";

let game: Phaser.Game | null = null;

export function bootGame(): void {
  if (game || !document.getElementById("game-root")) return;
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game-root",
    backgroundColor: "#0b1120",
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: 960,
      height: 640,
    },
    scene: [MainScene],
    // 동적 조명은 손전등 원뿔만 쓰므로 적게 (모바일 성능)
    render: { maxLights: 6 },
    input: { keyboard: true },
  });
  watchViewport();
}

/**
 * 휴대폰에서 앱을 내렸다가 다시 켜거나 화면을 돌리면, 브라우저가 잠깐 다른 크기를 알려준 뒤
 * 마지막 크기 변경을 보내지 않아 게임 화면이 확대된 채 남는 경우가 있다.
 * 다시 보일 때마다 확대를 되돌리고 게임 크기를 몇 번 다시 잰다.
 */
function watchViewport(): void {
  const refit = () => {
    resetPageZoom();
    for (const delay of [60, 300, 900]) {
      window.setTimeout(() => {
        window.scrollTo(0, 0);
        game?.scale.refresh();
      }, delay);
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refit();
  });
  window.addEventListener("pageshow", refit);
  window.addEventListener("orientationchange", refit);
  window.addEventListener("focus", refit);
  window.visualViewport?.addEventListener("resize", () => game?.scale.refresh());
}

/** 브라우저 확대(입력창 자동 확대 등)를 1배로 되돌린다: viewport 설정을 다시 써 넣으면 대부분의 휴대폰 브라우저가 다시 맞춘다. */
function resetPageZoom(): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta) return;
  const content = "width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover";
  meta.setAttribute("content", `${content}, user-scalable=no`);
  window.setTimeout(() => meta.setAttribute("content", content), 50);
}
