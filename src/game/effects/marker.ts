import * as THREE from "three";
import type { Game } from "../game";
import { PI } from "../math";
import { paint, vec } from "../scene/parts";

/** Above his head, high enough for a hat. */
const HEIGHT = 0.27;

/** A blue arrow over your own head, for when there are two of you. */
export class YouMarker {
  private readonly sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: arrow(), transparent: true, depthWrite: false }),
  );

  constructor(private readonly game: Game) {
    this.sprite.scale.set(0.11, 0.11, 1);
    this.sprite.renderOrder = 6;
    game.stage.scene.add(this.sprite);
  }

  draw() {
    const { match, actors, clock, calm } = this.game;
    this.sprite.visible = actors.length > 1 && ["intro", "fight"].includes(match.phase);
    if (!this.sprite.visible) return;
    actors[0].bones.Head.getWorldPosition(head);
    const hop = calm ? 0 : 0.012 * Math.sin(clock * 5);
    this.sprite.position.set(head.x, head.y + HEIGHT + hop, 0.2);
  }
}

const head = vec();

const arrow = () =>
  paint(96, 96, (g) => {
    g.translate(48, 40);
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const angle = PI / 2 + (i * 2 * PI) / 3;
      g[i ? "lineTo" : "moveTo"](Math.cos(angle) * 34, Math.sin(angle) * 34);
    }
    g.closePath();
    g.lineJoin = "round";
    g.lineWidth = 20;
    g.strokeStyle = "#141852";
    g.stroke();
    g.lineWidth = 7;
    g.strokeStyle = g.fillStyle = "#3d5cff";
    g.stroke();
    g.fill();
  });
