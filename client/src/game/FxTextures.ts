import type Phaser from "phaser";

/**
 * 시각 효과용 작은 텍스처를 코드로 한 번만 만든다 (외부 에셋 없음).
 * - fx_dot: 8x8 부드러운 흰 점 (먼지·불꽃·핏방울·연기)
 * - fx_streak: 2x14 흰 선 (빗줄기)
 * - fx_softshadow: 48x16 가운데가 진한 검은 타원 (발밑·시체 그림자)
 * - fx_grain: 128x128 흑백 노이즈 (필름 그레인)
 */
export function ensureFxTextures(textures: Phaser.Textures.TextureManager): void {
  if (!textures.exists("fx_dot")) {
    const t = textures.createCanvas("fx_dot", 8, 8);
    const c = t?.getContext();
    if (t && c) {
      const g = c.createRadialGradient(4, 4, 0, 4, 4, 4);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.6, "rgba(255,255,255,0.6)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 8, 8);
      t.refresh();
    }
  }
  if (!textures.exists("fx_streak")) {
    const t = textures.createCanvas("fx_streak", 2, 14);
    const c = t?.getContext();
    if (t && c) {
      const g = c.createLinearGradient(0, 0, 0, 14);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(1, "rgba(255,255,255,1)");
      c.fillStyle = g;
      c.fillRect(0, 0, 2, 14);
      t.refresh();
    }
  }
  if (!textures.exists("fx_softshadow")) {
    const t = textures.createCanvas("fx_softshadow", 48, 16);
    const c = t?.getContext();
    if (t && c) {
      c.save();
      c.scale(1, 16 / 48);
      const g = c.createRadialGradient(24, 24, 0, 24, 24, 24);
      g.addColorStop(0, "rgba(0,0,0,0.75)");
      g.addColorStop(0.55, "rgba(0,0,0,0.45)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 48, 48);
      c.restore();
      t.refresh();
    }
  }
  if (!textures.exists("fx_grain")) {
    const size = 128;
    const t = textures.createCanvas("fx_grain", size, size);
    const c = t?.getContext();
    if (t && c) {
      const img = c.createImageData(size, size);
      for (let i = 0; i < size * size; i += 1) {
        const v = Math.floor(Math.random() * 256);
        img.data[i * 4] = v;
        img.data[i * 4 + 1] = v;
        img.data[i * 4 + 2] = v;
        img.data[i * 4 + 3] = 255;
      }
      c.putImageData(img, 0, 0);
      t.refresh();
    }
  }
}
