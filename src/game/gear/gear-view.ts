import * as THREE from "three";
import type { Move } from "../data/moves";
import type { Hand } from "../fighter/player";
import type { Game } from "../game";
import { clamp, ease, lerp, PI } from "../math";
import type { SoftBody } from "../physics/soft-body";
import { hoop, matte, put, span, vec } from "../scene/parts";
import type { Facing, GearId } from "../types";
import { cordOut } from "./cord";
import * as models from "./models";
import type { Shot } from "./shots";

const SOFT = ["pillow", "noodle"] as const;
const MOST_THROWN = 4;
const MOST_BUBBLES = 6;

/** Shows what the fighter holds, and what has left his hand. */
export class GearView {
  /** Where his fist is, which way the gear leaves it, and which way the palm looks. */
  readonly gripAt = vec();
  readonly gripUp = vec();
  private readonly gripPalm = vec();

  private readonly hand = new THREE.Group();
  private readonly soft: Record<(typeof SOFT)[number], SoftBody>;
  /** Gear that stays in his hand, by what it is. */
  private readonly rigid: Partial<Record<GearId, THREE.Group>>;
  private readonly hammer = models.squeakyHammer();
  private readonly sledge = models.sledgehammer();
  private readonly tape = models.tapeMeasure();
  private readonly extinguisher = models.fireExtinguisher();
  private readonly yoyo = models.yoyo();
  private readonly yoyoLoop: THREE.Mesh;
  private readonly balloon = models.waterBalloon();
  private readonly can = models.paintCan();
  private readonly balloonsInAir: models.Thrown[];
  private readonly cansInAir: models.Thrown[];
  private readonly bubbles: THREE.Sprite[];
  /** The big bubble or heap of foam round a robot. */
  private readonly trap: THREE.Sprite;
  private readonly cordEnd = vec();
  private facing: Facing = 1;
  private reelTurn = 0;
  private wasAway = false;

  constructor(private readonly game: Game) {
    const { scene } = game.stage;
    this.soft = { pillow: models.pillow(scene), noodle: models.noodle(scene) };
    this.rigid = {
      hammer: this.hammer.group,
      bubble: models.bubbleWand(),
      balloon: this.balloon.group,
      pan: models.fryingPan(),
      bat: models.baseballBat(),
      sledge: this.sledge.group,
      tape: this.tape.group,
      paint: this.can.group,
      foam: this.extinguisher.group,
    };
    this.balloon.group.position.y = 0.052;
    this.can.body!.position.set(-0.006, 0.058, 0.016);
    for (const group of Object.values(this.rigid)) {
      group.visible = false;
      this.hand.add(group);
    }
    this.yoyoLoop = put(
      this.hand,
      hoop(0.0125, 0.0026),
      matte("#e4523f"),
      [0.008, 0.012, 0.012],
      1,
      [0.3, 0.9, 0],
    );

    const { blade, hook } = this.tape;
    for (const object of [this.yoyo.group, this.yoyo.string, this.yoyoLoop, blade, hook]) {
      object.visible = false;
      object.castShadow = object.receiveShadow = true;
    }
    scene.add(this.yoyo.group, this.yoyo.string, blade, hook);

    const spare = (make: () => models.Thrown) =>
      Array.from({ length: MOST_THROWN }, () => {
        const thrown = make();
        thrown.group.visible = false;
        scene.add(thrown.group);
        return thrown;
      });
    this.balloonsInAir = spare(models.waterBalloon);
    this.cansInAir = spare(models.paintCan);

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
    this.trap = sprite();

    // gear stands along the thumb, a little towards the fingers
    const up = THUMB.clone()
      .multiplyScalar(Math.cos(0.436))
      .addScaledVector(FINGERS, Math.sin(0.436))
      .normalize();
    this.hand.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(vec().crossVectors(up, PALM).normalize(), up, PALM),
    );
  }

  /** Puts everything in another fighter's hand. */
  attachTo(bone: THREE.Bone, [alongFingers, offPalm]: readonly [number, number]) {
    bone.add(this.hand);
    this.hand.position.copy(FINGERS).multiplyScalar(alongFingers).addScaledVector(PALM, offPalm);
  }

  /** The part of the gear that draws a trail: from its middle to its tip. */
  tip(hand: Hand, length: number, from: THREE.Vector3, to: THREE.Vector3) {
    const soft = this.soft[hand as keyof typeof this.soft];
    if (soft) {
      from.copy(soft.pointAt(0.45));
      to.copy(soft.pointAt(1));
      return;
    }
    from.copy(this.gripAt).addScaledVector(this.gripUp, length * 0.5);
    to.copy(this.gripAt).addScaledVector(this.gripUp, length);
  }

  /** @param seconds real time, so soft toys keep wobbling through a hit */
  update(seconds: number, alpha: number) {
    const { player } = this.game;
    const { hand } = player;
    const move = player.state === "attack" ? player.move : null;
    const size = this.sizeInHand(seconds);
    const shown = size > 0.02;
    this.findGrip();

    if (this.facing !== player.facing) {
      this.facing = player.facing;
      for (const id of SOFT) this.soft[id].mirror();
    }
    for (const id of SOFT) {
      const held = shown && hand === id;
      this.soft[id].show(held);
      if (held) this.soft[id].update(this.gripAt, this.gripUp, this.gripPalm, seconds, size);
    }
    for (const [id, group] of Object.entries(this.rigid)) {
      group.visible = shown && hand === id;
      group.scale.setScalar(Math.max(0.01, size));
    }
    this.turnHead(hand, move, seconds);
    if (hand === "paint") this.can.colour.set(models.paintColour(player.ammo.paint!));
    if (hand === "balloon") this.balloon.colour.set(models.balloonColour(player.ammo.balloon!));
    if (hand === "foam") this.blowFoam(move);
    this.drawTape(shown && hand === "tape", size, move, alpha);
    this.drawYoyo(shown && hand === "yoyo", size, move, seconds, alpha);
    this.drawThrown(this.balloonsInAir, "balloon", alpha);
    this.drawThrown(this.cansInAir, "paint", alpha);
    this.drawBubbles(alpha);
    this.drawTrap();
  }

  /** It springs open when he takes it out. */
  private sizeInHand(seconds: number) {
    const { player, sound } = this.game;
    const away = player.gearAway;
    if (away && !this.wasAway && player.hand !== "bare") sound.play("swap");
    this.wasAway = away;
    player.gearOut = clamp(player.gearOut + (away ? -8 : 5) * seconds, 0, 1);
    if (!player.holdsGear) return 0;
    const out = player.gearOut;
    return out < 1 ? 1 + 2.7 * (out - 1) ** 3 + 1.7 * (out - 1) ** 2 : 1;
  }

  private findGrip() {
    this.hand.updateWorldMatrix(false, false);
    const e = this.hand.matrixWorld.elements;
    this.gripAt.set(e[12], e[13], e[14]);
    this.gripUp.set(e[4], e[5], e[6]).normalize();
    this.gripPalm.set(e[8], e[9], e[10]).normalize();
  }

  /** The business end always leads. */
  private turnHead(hand: Hand, move: Move | null, seconds: number) {
    const turn = (group: THREE.Object3D, swings: RegExp) => {
      const wanted = move && swings.test(move.clip) ? PI / 2 : 0;
      group.rotation.y = lerp(group.rotation.y, wanted, 1 - Math.exp(-seconds * 22));
    };
    if (hand === "hammer") turn(this.hammer.head, /Swing/);
    else if (hand === "sledge") turn(this.sledge.head, /Swing/);
    else if (hand === "pan") turn(this.rigid.pan!, /Smash/);
  }

  private blowFoam(move: Move | null) {
    const { player, particles, random, hitStop } = this.game;
    if (move?.shot !== "bubble" || hitStop > 0) return;
    const blows = player.frame >= move.releaseAt! - 2 && player.frame < move.releaseAt! + 9;
    if (!blows) return;
    this.extinguisher.nozzle.getWorldPosition(spot);
    for (let i = 0; i < 2; i++) {
      particles.emit(particles.pictures.puff, {
        x: spot.x,
        y: spot.y,
        z: spot.z + 0.02,
        vx: player.facing * (1.3 + random.next() * 1.5),
        vy: (random.next() - 0.4) * 0.6,
        gravity: 0.5,
        angle: random.next() * 6,
        from: 0.035,
        to: 0.13,
        life: Math.trunc(14 + random.next() * 8),
      });
    }
  }

  /** Where the end of a cord is, when it is out. */
  private castTo(move: Move, out: number) {
    const slope = move.cordSlope ?? 0;
    const flat = 1 / Math.hypot(1, slope);
    this.cordEnd.set(
      this.gripAt.x + this.game.player.facing * flat * (move.cordLength! * out + 0.03),
      this.gripAt.y + slope * flat * move.cordLength! * out,
      this.gripAt.z,
    );
  }

  private outNow(move: Move | null, alpha: number) {
    return move?.cord ? cordOut(move, (this.game.player.frame + alpha) * move.rate) : 0;
  }

  private drawTape(shown: boolean, size: number, move: Move | null, alpha: number) {
    const { mouth, blade, hook, marks } = this.tape;
    blade.visible = hook.visible = shown;
    if (!shown) return;
    mouth.getWorldPosition(spot);
    const out = this.outNow(move, alpha);
    if (out > 0) this.castTo(move!, out);
    else {
      const e = this.hand.matrixWorld.elements;
      this.cordEnd.copy(spot).addScaledVector(across.set(e[0], e[1], e[2]).normalize(), -0.013);
    }
    // flat side up, with its marks fixed to the hook
    across.subVectors(this.cordEnd, spot);
    const length = Math.max(0.012, across.length());
    across.normalize();
    upwards
      .set(0, 0.86, -0.5)
      .addScaledVector(across, -across.y * 0.86)
      .normalize();
    sideways.crossVectors(upwards, across);
    blade.position.copy(spot);
    blade.quaternion.setFromRotationMatrix(basis.makeBasis(across, sideways, upwards));
    blade.scale.set(length, 1, size);
    marks.repeat.x = length / 0.1;
    marks.offset.x = -length / 0.1;
    hook.position.copy(spot).addScaledVector(across, length).addScaledVector(sideways, -0.007);
    hook.quaternion.copy(blade.quaternion);
  }

  private drawYoyo(
    shown: boolean,
    size: number,
    move: Move | null,
    seconds: number,
    alpha: number,
  ) {
    const { group, reel, string } = this.yoyo;
    group.visible = string.visible = this.yoyoLoop.visible = shown;
    if (!shown) return;
    const { player, phase, clock } = this.game;
    const out = this.outNow(move, alpha);
    if (out > 0) {
      this.castTo(move!, out);
      this.reelTurn += seconds * 34;
    } else {
      const drop = 0.5 - 0.5 * Math.cos(clock * 4.4);
      const relaxed = player.state === "stance" || player.state === "walk" || phase === "shop";
      this.cordEnd.set(
        this.gripAt.x + player.facing * 0.015,
        this.gripAt.y - 0.05 - 0.12 * drop * (relaxed ? 1 : 0.35),
        this.gripAt.z + 0.02,
      );
      this.reelTurn += seconds * (6 + 16 * drop);
    }
    const jump = out > 0 || group.position.distanceToSquared(this.cordEnd) > 0.09;
    group.position.lerp(this.cordEnd, jump ? 1 : 1 - Math.exp(-seconds * 26));
    group.scale.setScalar(Math.max(0.01, size));
    reel.rotation.z = -this.reelTurn;
    span(string, this.gripAt, group.position, 0.003);
  }

  private drawThrown(spares: readonly models.Thrown[], gear: GearId, alpha: number) {
    const shots = this.game.shots.list.filter((s) => s.kind === "balloon" && s.gear === gear);
    spares.forEach((thrown, i) => {
      const shot = shots[i];
      thrown.group.visible = !!shot;
      if (!shot) return;
      placeAt(thrown.group, shot, alpha, 0.06);
      if (gear === "paint") {
        const spin = shot.skids ? 0.34 : 0.22;
        thrown.group.rotation.z = -(shot.age + alpha) * spin * shot.direction;
        thrown.body!.rotation.set(shot.skids ? PI / 2 : 0, 0, 0);
        thrown.colour.set(shot.tint!);
      } else {
        const wobble = 0.07 * Math.sin(shot.age * 0.9);
        thrown.group.rotation.z = -shot.age * 0.16 * shot.direction;
        thrown.group.scale.set(1 + wobble, 1 - wobble, 1);
        thrown.colour.set(models.balloonColour(shot.hue));
      }
    });
  }

  private drawBubbles(alpha: number) {
    const { shots, clock, particles } = this.game;
    const flying = shots.list.filter((shot) => shot.kind !== "balloon");
    this.bubbles.forEach((sprite, i) => {
      const shot = flying[i];
      sprite.visible = !!shot;
      if (!shot) return;
      const foam = shot.gear === "foam";
      const wobble = 0.05 * Math.sin(clock * 9 + shot.hue);
      const size = shot.radius * 2.1;
      placeAt(sprite, shot, alpha, 0.12);
      sprite.scale.set(size * (1 + wobble), size * (1 - wobble), 1);
      sprite.material.map = foam ? particles.pictures.puff : particles.pictures.soap;
      sprite.material.rotation = foam ? shot.age * 0.05 : 0;
      sprite.material.opacity = 1;
    });
  }

  private drawTrap() {
    const { trap } = this;
    const { robot, clock, particles } = this.game;
    trap.visible = robot.state === "bubble";
    if (!trap.visible) return;
    const { foe } = robot;
    const at = robot.rig.group.position;
    const foam = robot.trapGear === "foam";
    const grown = 0.6 + 0.4 * ease.out(Math.min(1, robot.frame / 9));
    const wobble = 0.03 * Math.sin(clock * 7) + ((0.1 * robot.wobble) / 12) * Math.sin(clock * 60);
    trap.material.map = foam ? particles.pictures.heap : particles.pictures.soap;
    trap.material.rotation = 0;
    // it flickers when it is about to go
    trap.material.opacity = robot.trapFor < 34 && robot.trapFor % 8 < 4 ? 0.82 : 1;
    if (foam) {
      const width = foe.halfWidth * 3.3 + 0.1;
      const height = foe.height * 0.74 * grown;
      trap.position.set(at.x, height * 0.47, 0.42);
      trap.scale.set(width * grown * (1 + wobble * 0.6), height * (1 - wobble * 0.6), 1);
    } else {
      const size = Math.max(foe.height * 0.62, foe.halfWidth * 1.7) * 2 * grown;
      trap.position.set(at.x, at.y + foe.height * 0.47, 0.42);
      trap.scale.set(size * (1 + wobble), size * (1 - wobble), 1);
    }
  }
}

/* directions in the hand of the standing model */
const FINGERS = vec(-0.752, -0.658, 0.041);
const THUMB = vec(0.031, 0.027, 0.999);
const PALM = vec(0.659, -0.752, 0);

const spot = vec();
const across = vec();
const sideways = vec();
const upwards = vec();
const basis = new THREE.Matrix4();

function placeAt(object: THREE.Object3D, shot: Shot, alpha: number, z: number) {
  object.position.set(lerp(shot.previousX, shot.x, alpha), lerp(shot.previousY, shot.y, alpha), z);
}
