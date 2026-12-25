import type Phaser from "phaser";

/**
 * 게임 화면 전체 분위기: 살짝 어둡고 차가운 색감 + 가장자리 비네트.
 * 카메라 필터라 맵·캐릭터·이펙트 모두에 같이 걸린다 (React UI 는 그대로).
 */
export function applyAtmosphere(camera: Phaser.Cameras.Scene2D.Camera): void {
  const grade = camera.filters.external.addColorMatrix();
  const cm = grade.colorMatrix;
  cm.saturate(-0.22); // 채도를 조금 빼서 낡고 가라앉은 느낌
  cm.brightness(0.84, true); // 전체 밝기 16% 낮춤
  cm.contrast(0.08, true); // 어두워진 만큼 대비는 살짝 올림
  // 그림자 쪽을 푸르스름하게 (빨강·초록 조금 줄이고 파랑 유지)
  cm.multiply([0.94, 0, 0, 0, 0, 0, 0.97, 0, 0, 0, 0, 0, 1.03, 0, 0.01, 0, 0, 0, 1, 0], true);
  // 화면 가장자리를 어둡게
  camera.filters.external.addVignette(0.5, 0.5, 0.62, 0.38, 0x05070d);
}
