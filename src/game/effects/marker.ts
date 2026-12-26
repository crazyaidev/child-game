import * as THREE from "three";
import type { Game } from "../game";
import { PI } from "../math";
import { paint, vec } from "../scene/parts";

/** Above their head, high enough for a topknot or a hat. */
const HEIGHT = 0.21;

/** A pennant in your colour over your own head, for when there are two of you. */
export class YouMarker {
  private readonly sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: pennant(), transparent: true, depthWrite: false }),
  );

  constructor(private readonly game: Game) {
    this.sprite.scale.set(0.075, 0.075, 1);
    this.sprite.renderOrder = 6;
    game.stage.scene.add(this.sprite);
  }

  draw() {
    const { match, actors, clock, calm, spot, moon } = this.game;
    const shown = actors.length > 1 && ["intro", "fight"].includes(match.phase);
    this.sprite.visible = shown && !spot.on && !moon?.darkness;
    if (!this.sprite.visible) return;
    const [you] = actors;
    you.bones.Head.getWorldPosition(head);
    const hop = calm ? 0 : 0.008 * Math.sin(clock * 5);
    this.sprite.position.set(head.x, head.y + HEIGHT + hop, 0.2);
    this.sprite.material.color.set(you.player.fighter.dye).offsetHSL(0, 0.1, 0.12);
  }
}

const head = vec();

const pennant = () =>
  paint(96, 96, (g) => {
    g.translate(48, 38);
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const angle = PI / 2 + (i * 2 * PI) / 3;
      g[i ? "lineTo" : "moveTo"](Math.cos(angle) * 40, Math.sin(angle) * 40);
    }
    g.closePath();
    g.lineJoin = "miter";
    g.lineWidth = 12;
    g.strokeStyle = "#fff";
    g.stroke();
    g.fillStyle = "#fff";
    g.fill();
    g.globalCompositeOperation = "source-atop";
    g.lineWidth = 7;
    g.strokeStyle = "#c9c9c9";
    g.stroke();
  });
