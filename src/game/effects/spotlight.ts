import * as THREE from "three";
import type { Game } from "../game";
import { clamp, ease, PI } from "../math";
import { writeDown } from "../scene/lettering";
import { paint } from "../scene/parts";
import { SUPER_PAUSE } from "../sim/player";

/** How dark everything gets. */
const DARKEST = 0.93;
/** It takes this many steps to go dark, and to light up again. */
const FADES = 7;
/** Just behind the fighters, and out of reach of their arms. */
const BEHIND = -0.62;
const STROKE = { width: 3.1, height: 1.35 };

/** When a super move begins, everything goes dark but the fighters, and a brush writes behind whoever does it. */
export class Spotlight {
  private readonly dark = new THREE.MeshBasicMaterial({
    color: "#0b1113",
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  private readonly ink = new THREE.MeshBasicMaterial({
    map: brushStroke(),
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  private readonly chalk = new THREE.MeshBasicMaterial({
    color: "#e9ece7",
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  private readonly wall = new THREE.Mesh(new THREE.PlaneGeometry(22, 12), this.dark);
  private readonly floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 8), this.dark);
  private readonly stroke = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.ink);
  private readonly signs = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.chalk);
  private readonly written = new Map<string, THREE.Texture>();
  /** Whom it is on, and for how many more steps. */
  private player = 0;
  private left = 0;

  constructor(private readonly game: Game) {
    const { wall, floor, stroke, signs } = this;
    wall.position.set(0, 2, BEHIND - 0.03);
    floor.position.set(0, 0.0016, BEHIND + 3.97);
    floor.rotation.x = -PI / 2;
    stroke.position.z = BEHIND;
    signs.position.z = BEHIND + 0.01;
    wall.renderOrder = floor.renderOrder = 0;
    stroke.renderOrder = 1;
    signs.renderOrder = 2;
    game.stage.scene.add(wall, floor, signs, stroke);
    this.draw();
  }

  /** Whoever the camera should look at now. */
  get on() {
    return this.left > FADES ? this.actor : null;
  }

  private get actor() {
    return this.game.actors.find((a) => a!.player.index === this.player) ?? null;
  }

  turnTo(player: number) {
    this.player = player;
    this.left = SUPER_PAUSE;
    const { fighter } = this.actor!.player;
    this.ink.color.set(fighter.dye).offsetHSL(0, 0.08, 0.06);
    const text = fighter.styleChinese;
    this.signs.visible = !!text;
    if (text) this.chalk.map = this.write(text);
    this.chalk.needsUpdate = true;
  }

  private write(text: string) {
    let picture = this.written.get(text);
    if (!picture) {
      picture = paint(256, 270 * text.length, (g) => {
        g.fillStyle = "#fff";
        writeDown(g, text, 128, 0, 250, 1.07);
      });
      this.written.set(text, picture);
    }
    return picture;
  }

  /** Writes the characters of the fighters in this match now, so their first super move doesn't stutter. */
  prepare() {
    const { renderer } = this.game.stage;
    for (const { fighter } of this.game.match.players) {
      if (fighter.styleChinese) renderer.initTexture(this.write(fighter.styleChinese));
    }
    renderer.initTexture(this.ink.map!);
  }

  step() {
    if (this.left > 0) this.left--;
  }

  draw() {
    const { left, wall, floor, stroke, signs, game, actor } = this;
    const shown = left > 0 && !!actor;
    wall.visible = floor.visible = stroke.visible = shown;
    if (!shown) {
      signs.visible = false;
      return;
    }
    const gone = SUPER_PAUSE - left + 1;
    const share = ease.out(Math.min(1, gone / FADES, left / FADES));
    this.dark.opacity = DARKEST * share;
    const { x, y } = actor.root.position;
    const tall = actor.player.fighter.tall[0];
    const way = actor.facing;

    // the brush runs from behind him past his chest
    const drawn = game.calm ? 1 : ease.out(clamp(gone / 13, 0.02, 1));
    this.ink.opacity = Math.min(1, left / FADES);
    this.ink.map!.repeat.x = drawn;
    stroke.scale.set(STROKE.width * drawn * way, STROKE.height, 1);
    stroke.position.x = x + way * (STROKE.width * (drawn / 2 - 0.42));
    stroke.position.y = y + tall * 0.6;

    const text = actor.player.fighter.styleChinese;
    signs.visible = !!text;
    if (!text) return;
    const size = Math.min(0.31, 0.92 / text.length);
    signs.scale.set(size, size * 1.055 * text.length, 1);
    signs.position.x = x - way * 0.6;
    signs.position.y = y + tall * 0.62;
    this.chalk.opacity = share * clamp((gone - 4) / 8, game.calm ? 1 : 0, 1);
  }
}

/** One sweep of a broad brush that runs dry towards the end. */
const brushStroke = () =>
  paint(1024, 448, (g, width) => {
    const bristles = 150;
    // the same stroke every time
    let seed = 7;
    const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.lineCap = "round";
    for (let i = 0; i < bristles; i++) {
      const across = i / (bristles - 1) - 0.5;
      const edge = 1 - Math.abs(across) * 2;
      const from = 24 + luck() * 60 + (1 - edge) * 40;
      const dry = 0.5 + 0.36 * luck() + 0.12 * edge;
      const to = width - 14 - luck() * 250 * (1.1 - edge);
      const offset = across * 236 + (luck() - 0.5) * 5;
      g.lineWidth = 1.5 + luck() * 3.4;
      let pen = false;
      for (let x = from; x <= to; x += 9) {
        const t = x / width;
        // after a while the paint only comes off in places
        const paintLeft = t < dry || luck() > (t - dry) * 1.5;
        const y = 262 - 118 * t + 62 * Math.sin(t * 3.4 + 0.3) + offset * (0.82 + 0.3 * t);
        if (paintLeft && pen) g.lineTo(x, y);
        else if (paintLeft) {
          g.beginPath();
          g.moveTo(x, y);
        } else if (pen) g.stroke();
        pen = paintLeft;
      }
      g.strokeStyle = `rgba(255,255,255,${0.72 + 0.28 * luck()})`;
      if (pen) g.stroke();
    }
  });
