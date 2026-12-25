import * as THREE from "three";
import { balloonColour } from "../data/gear";
import type { Game } from "../game";
import { ease, lerp, PI } from "../math";
import type { Shot } from "../sim/shots";
import type { GearId } from "../types";
import * as models from "./models";

const MOST_THROWN = 8;
const MOST_BUBBLES = 8;

/** Shows what is in the air, and the bubbles and heaps of foam that somebody sits in. */
export class ShotsView {
  private readonly balloons: models.Thrown[];
  private readonly cans: models.Thrown[];
  private readonly bubbles: THREE.Sprite[];
  private readonly traps: THREE.Sprite[];

  constructor(private readonly game: Game) {
    const { scene } = game.stage;
    const spare = (make: () => models.Thrown) =>
      Array.from({ length: MOST_THROWN }, () => {
        const thrown = make();
        thrown.group.visible = false;
        scene.add(thrown.group);
        return thrown;
      });
    this.balloons = spare(models.waterBalloon);
    this.cans = spare(models.paintCan);

    const { soap } = game.particles.pictures;
    const sprite = () => {
      const made = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: soap, transparent: true, depthWrite: false }),
      );
      made.visible = false;
      made.renderOrder = 3;
      scene.add(made);
      return made;
    };
    this.bubbles = Array.from({ length: MOST_BUBBLES }, sprite);
    this.traps = [sprite(), sprite(), sprite()];
  }

  update(alpha: number) {
    this.drawThrown(this.balloons, "balloon", alpha);
    this.drawThrown(this.cans, "paint", alpha);
    this.drawBubbles(alpha);
    this.drawTraps();
  }

  private place(object: THREE.Object3D, shot: Shot, alpha: number, z: number) {
    object.position.set(
      lerp(shot.previousX, shot.x, alpha) * this.game.mirror,
      lerp(shot.previousY, shot.y, alpha),
      z,
    );
  }

  private drawThrown(spares: readonly models.Thrown[], gear: GearId, alpha: number) {
    const { match, mirror } = this.game;
    const shots = match.shots.list.filter((s) => s.kind === "balloon" && s.gear === gear);
    spares.forEach((thrown, i) => {
      const shot = shots[i];
      thrown.group.visible = !!shot;
      if (!shot) return;
      const direction = shot.direction * mirror;
      this.place(thrown.group, shot, alpha, 0.06);
      if (gear === "paint") {
        const spin = shot.skids ? 0.34 : 0.22;
        thrown.group.rotation.z = -(shot.age + alpha) * spin * direction;
        thrown.body!.rotation.set(shot.skids ? PI / 2 : 0, 0, 0);
        thrown.colour.set(shot.tint!);
      } else {
        const wobble = 0.07 * Math.sin(shot.age * 0.9);
        thrown.group.rotation.z = -shot.age * 0.16 * direction;
        thrown.group.scale.set(1 + wobble, 1 - wobble, 1);
        thrown.colour.set(balloonColour(shot.hue));
      }
    });
  }

  private drawBubbles(alpha: number) {
    const { match, clock, particles } = this.game;
    const flying = match.shots.list.filter((shot) => shot.kind !== "balloon");
    this.bubbles.forEach((sprite, i) => {
      const shot = flying[i];
      sprite.visible = !!shot;
      if (!shot) return;
      const foam = shot.gear === "foam";
      const wobble = 0.05 * Math.sin(clock * 9 + shot.hue);
      const size = shot.radius * 2.1;
      this.place(sprite, shot, alpha, 0.12);
      sprite.scale.set(size * (1 + wobble), size * (1 - wobble), 1);
      sprite.material.map = foam ? particles.pictures.puff : particles.pictures.soap;
      sprite.material.rotation = foam ? shot.age * 0.05 : 0;
      sprite.material.opacity = 1;
    });
  }

  private drawTraps() {
    const { actors, match, robotView } = this.game;
    const { robot } = match;
    const [robotTrap, ...playerTraps] = this.traps;
    robotTrap.visible = !!robot?.trapped;
    if (robot?.trapped) {
      const { height, halfWidth } = robot.foe;
      const foam = robot.trapGear === "foam";
      this.drawTrap(robotTrap, robot, robotView.rig.group.position, { height, halfWidth, foam });
    }
    playerTraps.forEach((trap, i) => {
      const actor = actors[i];
      trap.visible = !!actor?.player.trapped && actor.root.visible;
      if (!trap.visible) return;
      const size = { height: 0.78, halfWidth: 0.2, foam: false };
      this.drawTrap(trap, actor!.player, actor!.root.position, size);
    });
  }

  private drawTrap(
    trap: THREE.Sprite,
    { frame, trapFor, wobble: shaken }: { frame: number; trapFor: number; wobble: number },
    at: THREE.Vector3,
    { height, halfWidth, foam }: { height: number; halfWidth: number; foam: boolean },
  ) {
    const { clock, particles } = this.game;
    const grown = 0.6 + 0.4 * ease.out(Math.min(1, frame / 9));
    const wobble = 0.03 * Math.sin(clock * 7) + ((0.1 * shaken) / 12) * Math.sin(clock * 60);
    trap.material.map = foam ? particles.pictures.heap : particles.pictures.soap;
    trap.material.rotation = 0;
    // it flickers when it is about to go
    trap.material.opacity = trapFor < 34 && trapFor % 8 < 4 ? 0.82 : 1;
    if (foam) {
      const width = halfWidth * 3.3 + 0.1;
      const tall = height * 0.74 * grown;
      trap.position.set(at.x, tall * 0.47, 0.42);
      trap.scale.set(width * grown * (1 + wobble * 0.6), tall * (1 - wobble * 0.6), 1);
    } else {
      const size = Math.max(height * 0.62, halfWidth * 1.7) * 2 * grown;
      trap.position.set(at.x, at.y + height * 0.47, 0.42);
      trap.scale.set(size * (1 + wobble), size * (1 - wobble), 1);
    }
  }
}
