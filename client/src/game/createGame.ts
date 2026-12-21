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
    input: { keyboard: true },
  });
}
