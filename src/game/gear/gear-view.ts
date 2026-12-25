import * as THREE from "three";
import { balloonColour, paintColour } from "../data/gear";
import type { Move } from "../data/moves";
import type { Actor } from "../fighter/actor";
import { clamp, lerp, PI } from "../math";
import type { SoftBody } from "../physics/soft-body";
import { hoop, matte, put, span, vec } from "../scene/parts";
import { cordOut } from "../sim/cord";
import type { Hand } from "../sim/player";
import type { Facing, GearId } from "../types";
import * as models from "./models";

const SOFT = ["pillow", "noodle"] as const;

/** Shows what a fighter holds. */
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
  private readonly cordEnd = vec();
  private facing: Facing = 1;
  private reelTurn = 0;
  /** 0 is put away, 1 is out. */
  private out = 1;
  private wasAway = false;
  private lastHand: Hand = "bare";
  private hadNone = false;

  constructor(private readonly actor: Actor) {
    const { scene } = actor.game.stage;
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

    // gear stands along the thumb, a little towards the fingers
    const up = THUMB.clone()
      .multiplyScalar(Math.cos(0.436))
      .addScaledVector(FINGERS, Math.sin(0.436))
      .normalize();
    this.hand.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(vec().crossVectors(up, PALM).normalize(), up, PALM),
    );
  }

  /** He takes it out again, for a new round. */
  putAway() {
    this.out = 0;
  }

  /** Nobody is holding anything. */
  hide() {
    for (const id of SOFT) this.soft[id].show(false);
    const { group, string } = this.yoyo;
    for (const object of [group, string, this.yoyoLoop, this.tape.blade, this.tape.hook]) {
      object.visible = false;
    }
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
    const { player, facing } = this.actor;
    const { hand } = player;
    const move = player.state === "attack" ? player.move : null;
    const size = this.sizeInHand(seconds);
    const shown = size > 0.02;
    this.findGrip();

    if (this.facing !== facing) {
      this.facing = facing;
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
    if (hand === "paint") this.can.colour.set(paintColour(player.ammo.paint!));
    if (hand === "balloon") this.balloon.colour.set(balloonColour(player.ammo.balloon!));
    if (hand === "foam") this.blowFoam(move);
    this.drawTape(shown && hand === "tape", size, move, alpha);
    this.drawYoyo(shown && hand === "yoyo", size, move, seconds, alpha);
  }

  /** It springs open when he takes it out, and when there is something to throw again. */
  private sizeInHand(seconds: number) {
    const { player, game } = this.actor;
    const { hand } = player;
    const none = hand !== "bare" && player.ammo[hand] === 0;
    if (hand !== this.lastHand || (this.hadNone && !none)) this.out = 0;
    this.lastHand = hand;
    this.hadNone = none;

    const away = player.gearAway;
    if (away && !this.wasAway && hand !== "bare") game.sound.play("swap");
    this.wasAway = away;
    this.out = clamp(this.out + (away ? -8 : 5) * seconds, 0, 1);
    if (!player.holdsGear) return 0;
    const { out } = this;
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
    const { player, facing, game } = this.actor;
    const { particles, random, match } = game;
    if (move?.shot !== "bubble" || match.hitStop > 0) return;
    const blows = player.frame >= move.releaseAt! - 2 && player.frame < move.releaseAt! + 9;
    if (!blows) return;
    this.extinguisher.nozzle.getWorldPosition(spot);
    for (let i = 0; i < 2; i++) {
      particles.emit(particles.pictures.puff, {
        x: spot.x,
        y: spot.y,
        z: spot.z + 0.02,
        vx: facing * (1.3 + random.next() * 1.5),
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
      this.gripAt.x + this.actor.facing * flat * (move.cordLength! * out + 0.03),
      this.gripAt.y + slope * flat * move.cordLength! * out,
      this.gripAt.z,
    );
  }

  private outNow(move: Move | null, alpha: number) {
    return move?.cord ? cordOut(move, (this.actor.player.frame + alpha) * move.rate) : 0;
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
    const { player, facing, clock, game } = this.actor;
    const out = this.outNow(move, alpha);
    if (out > 0) {
      this.castTo(move!, out);
      this.reelTurn += seconds * 34;
    } else {
      const drop = 0.5 - 0.5 * Math.cos(clock * 4.4);
      const relaxed = player.state === "stance" || player.state === "walk" || game.phase === "shop";
      this.cordEnd.set(
        this.gripAt.x + facing * 0.015,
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
