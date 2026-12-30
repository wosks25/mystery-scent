/**
 * 그래픽 품질 설정 (고급 / 가볍게). React 설정 UI 와 Phaser 장면이 둘 다 읽는다.
 * 서로 직접 import 하지 않도록 bridge 에 둔다. 바꿀 때는 EventBus "graphics:setQuality" 로 알린다.
 */
export type GraphicsQuality = "high" | "low";

const KEY = "mystery-scent:graphics";

/** 저장값이 없으면 모두 고급. 느린 기기는 설정 창에서 끈다. */
export function loadGraphicsQuality(): GraphicsQuality {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved === "high" || saved === "low") return saved;
  } catch {
    // 저장소를 못 쓰는 환경이면 기본값
  }
  return "high";
}

export function saveGraphicsQuality(quality: GraphicsQuality): void {
  try {
    window.localStorage.setItem(KEY, quality);
  } catch {
    // 저장 실패는 무시 (이번 접속 동안만 적용)
  }
}
