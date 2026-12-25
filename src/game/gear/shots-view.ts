import * as THREE from "three";
import { bagColour } from "../data/gear";
import type { Game } from "../game";
import { ease, lerp, PI } from "../math";
import type { Shot } from "../sim/shots";
import type { GearId } from "../types";
import * as models from "./models";

const MOST_THROWN = 8;
const MOST_PUFFS = 8;

/** Shows what is in the air, and the heap of foam that a wooden man sits in. */
export class ShotsView {
  private readonly bags: models.Thrown[];
  private readonly cans: models.Thrown[];
  private readonly puffs: THREE.Sprite[];
  private readonly heap: THREE.Sprite;
  /** One for each player. */
  private readonly gusts: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];

  constructor(private readonly game: Game) {
    const { scene } = game.stage;
    const spare = (make: () => models.Thrown) =>
      Array.from({ length: MOST_THROWN }, () => {
        const thrown = make();
        thrown.group.visible = false;
        scene.add(thrown.group);
        return thrown;
      });
    this.bags = spare(models.throwingBag);
    this.cans = spare(models.paintCan);

    const { puff, heap } = game.particles.pictures;
    const sprite = (map: THREE.Texture) => {
      const made = new THREE.Sprite(
        new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }),
      );
      made.visible = false;
      made.renderOrder = 3;
      scene.add(made);
      return made;
    };
    this.puffs = Array.from({ length: MOST_PUFFS }, () => sprite(puff));
    this.heap = sprite(heap);
    this.gusts = [0, 1].map(() => {
      const air = new THREE.MeshBasicMaterial({
        map: game.particles.pictures.gust,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const gust = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), air);
      gust.renderOrder = 3;
      gust.visible = false;
      scene.add(gust);
      return gust;
    });
  }

  update(alpha: number) {
    this.drawThrown(this.bags, "bags", alpha);
    this.drawThrown(this.cans, "paint", alpha);
    this.drawPuffs(alpha);
    this.drawGusts(alpha);
    this.drawHeap();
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
    const shots = match.shots.list.filter((s) => s.kind === "thrown" && s.gear === gear);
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
        thrown.group.rotation.z = -(shot.age + alpha) * 0.24 * direction;
        thrown.colour.set(bagColour(shot.hue));
      }
    });
  }

  private drawPuffs(alpha: number) {
    const { match, clock } = this.game;
    const flying = match.shots.list.filter(({ kind }) => kind === "puff" || kind === "fizz");
    this.puffs.forEach((sprite, i) => {
      const shot = flying[i];
      sprite.visible = !!shot;
      if (!shot) return;
      const wobble = 0.05 * Math.sin(clock * 9 + shot.hue);
      const size = shot.radius * 2.1;
      this.place(sprite, shot, alpha, 0.12);
      sprite.scale.set(size * (1 + wobble), size * (1 - wobble), 1);
      sprite.material.rotation = shot.age * 0.05;
    });
  }

  private drawGusts(alpha: number) {
    const { match, mirror } = this.game;
    const flying = match.shots.list.filter(({ kind }) => kind === "gust");
    this.gusts.forEach((gust, i) => {
      const shot = flying[i];
      gust.visible = !!shot;
      if (!shot) return;
      const age = (shot.age + alpha) / shot.life;
      const size = 0.42 + 0.34 * Math.min(1, age * 4);
      this.place(gust, shot, alpha, 0.1);
      gust.scale.set(size * 0.9 * shot.direction * mirror, size, 1);
      gust.material.opacity = Math.min(1, age * 9, (1 - age) * 3);
    });
  }

  private drawHeap() {
    const { match, robotView, clock } = this.game;
    const { robot } = match;
    const { heap } = this;
    heap.visible = !!robot?.buried;
    if (!robot?.buried) return;
    const { frame, buriedFor, wobble: shaken } = robot;
    const { height, halfWidth } = robot.foe;
    const grown = 0.6 + 0.4 * ease.out(Math.min(1, frame / 9));
    const wobble = 0.03 * Math.sin(clock * 7) + ((0.1 * shaken) / 12) * Math.sin(clock * 60);
    // it flickers when it is about to go
    heap.material.opacity = buriedFor < 34 && buriedFor % 8 < 4 ? 0.82 : 1;
    const width = halfWidth * 3.3 + 0.1;
    const tall = height * 0.74 * grown;
    heap.position.set(robotView.rig.group.position.x, tall * 0.47, 0.42);
    heap.scale.set(width * grown * (1 + wobble * 0.6), tall * (1 - wobble * 0.6), 1);
  }
}
