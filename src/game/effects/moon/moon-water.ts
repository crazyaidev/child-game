import * as THREE from "three";
import type { Actor } from "../../fighter/actor";
import type { Game } from "../../game";
import { clamp, lerp } from "../../math";
import { paint } from "../../scene/parts";
import type { PlaceLight } from "../../scene/place";
import { weather } from "../../scene/surfaces";
import type { Match } from "../../sim/match";
import { Lotus } from "./lotus";
import { Mirages } from "./mirages";
import { Night } from "./night";
import { IN_PICTURES, IN_WATER, Mirror, showOn } from "./passes";
import { Petals } from "./petals";
import { Pillar, SPLASH } from "./pillar";
import { DAWN, glide, LAST_PETALS, SCRIPT, spell } from "./script";
import { Verse } from "./verse";

/** The moon shines from behind them, and the flowers from below. */
const MOONLIGHT: PlaceLight = {
  sky: "#0a1a22",
  haze: "#0c2029",
  hazeFrom: 4,
  hazeTo: 30,
  sun: { colour: "#dcebf5", strength: 5.5, from: [1.2, 3, -3.2] },
  fill: { colour: "#a9c6da", strength: 1.7, from: [-2.6, 1.9, 3] },
  rim: { colour: "#ffb9c0", strength: 0.8, from: [0.8, -1, 2] },
  around: { above: "#0a1a22", level: "#0a1a22", below: "#0a1a22", strength: 0.26 },
  exposure: 1,
};

/**
 * Where the camera looks: from the one who does it, at 0, to the other one, at 1. Sizes are in metres. So much has to
 * be free behind his back, for him and for the writing.
 */
const VIEWS = [
  { time: 6, on: 0.5, y: 0.5, wide: 2.5, high: 1.6, free: 0.4 },
  { time: 40, on: 0.05, y: 0.55, wide: 1.6, high: 1.62, free: 0.7 },
  { time: 78, on: 0.05, y: 0.57, wide: 1.7, high: 1.46, free: 0.85 },
  { time: 134, on: 0.5, y: 0.37, wide: 2.56, high: 1.72, free: 0.78 },
  { time: 184, on: 0.52, y: 0.36, wide: 2.5, high: 1.6, free: 0.5 },
  { time: 232, on: 0.72, y: 0.6, wide: 2.5, high: 1.62, free: 0.55 },
  { time: 272, on: 0.7, y: 0.62, wide: 2.44, high: 1.54, free: 0.55 },
] as const;

/** A slow screen may miss this many steps. If more than that are missing at the end, somebody has left in the middle. */
const BETWEEN_PICTURES = 12;

/**
 * What a technique that is on no list looks like: night falls, the ground turns into a lake, flowers of light open on
 * it, and the water lifts the other one.
 */
export class MoonWater {
  private readonly noise = noisePicture();
  private readonly mirror: Mirror;
  private readonly night: Night;
  private readonly mirages: Mirages;
  private readonly lotus = new Lotus();
  private readonly petals = new Petals();
  private readonly pillar: Pillar;
  private readonly verse = new Verse();
  private readonly everything: readonly THREE.Object3D[];

  /** Steps since it began. It goes on for a while after the fight does. 0 is nothing. */
  private time = 0;
  private match: Match | null = null;
  private by = 0;
  private way = 1;
  private readonly here = new THREE.Vector3();
  private readonly there = new THREE.Vector3();
  /** Where his fingers touch the water, and where the other one falls into it. */
  private readonly hand = new THREE.Vector3();
  private readonly fall = new THREE.Vector3();
  private lit = false;

  constructor(private readonly game: Game) {
    const { stage } = game;
    this.mirror = new Mirror(stage);
    this.night = new Night(this.noise, this.mirror.target.texture, this.mirror.matrix);
    this.mirages = new Mirages(stage, this.noise);
    this.pillar = new Pillar(this.noise);
    this.everything = [
      this.night.group,
      this.mirages.group,
      this.lotus.mesh,
      this.petals.group,
      this.pillar.group,
      this.verse.group,
    ];
    stage.scene.add(...this.everything);
    stage.lampsShowOn(IN_WATER, IN_PICTURES);
    // the shaders are ready before anybody needs them
    stage.renderer.compile(stage.scene, stage.camera);
    this.show(false);
  }

  private show(visible: boolean) {
    for (const object of this.everything) object.visible = visible;
  }

  /** How much of the day is gone, from 0 to 1. */
  get darkness() {
    const { time } = this;
    if (!time) return 0;
    const { nightFrom, nightTo, release } = SCRIPT;
    return glide(time, nightFrom, nightTo) * (1 - glide(time, release + 4, release + DAWN));
  }

  /** What the camera should look at, while it lasts. */
  get view() {
    const { time, here, there, game } = this;
    if (!time || time > SCRIPT.release + 6 || game.calm) return null;
    const next = VIEWS.findIndex((view) => view.time > time);
    const b = VIEWS[next < 0 ? VIEWS.length - 1 : next];
    const a = VIEWS[Math.max(0, next < 0 ? VIEWS.length - 1 : next - 1)];
    const share = a === b ? 0 : glide(time, a.time, b.time);
    const mix = (key: "on" | "y" | "wide" | "high" | "free") => lerp(a[key], b[key], share);
    const [wide, high] = [mix("wide"), mix("high")];
    const seen = Math.max(wide, high * game.stage.camera.aspect) / 2;
    const over = Math.min(Math.abs(there.x - here.x) * mix("on"), seen - mix("free"));
    return {
      x: here.x + this.way * over,
      y: mix("y"),
      wide,
      high,
      // it glides by itself, so once the camera is on its way it doesn't have to be held back
      speed: lerp(3, 16, glide(time, 0, 44)),
    };
  }

  /**
   * Before everything else is drawn.
   *
   * @param alpha how far the screen is between two steps of the fight
   */
  follow(seconds: number, alpha: number) {
    const { match } = this.game;
    const { trance } = match;
    if (trance) {
      const time = Math.max(trance.step + alpha, 0.01);
      if (this.match !== match || !this.time || time < this.time - 20) this.begin(match, trance.by);
      this.time = time;
    } else if (this.time) {
      const { release } = SCRIPT;
      const cutShort = this.match !== match || this.time < release - BETWEEN_PICTURES;
      this.time = Math.max(this.time, release) + seconds * 60 * match.slow;
      if (cutShort || this.time > release + LAST_PETALS) this.end();
    }
  }

  private begin(match: Match, by: number) {
    const { game } = this;
    this.match = match;
    this.by = by;
    this.show(true);
    this.mirages.begin();
    for (const actor of game.actors) {
      const mine = actor!.player.index === by;
      const { root, view } = actor!;
      if (mine) {
        this.way = actor!.facing;
        this.here.copy(root.position).setY(0);
      }
      for (const part of [root, ...view.model.wardrobe.extras]) {
        showOn(IN_WATER, part);
        showOn(IN_PICTURES, part, mine);
      }
    }
    showOn(IN_WATER, game.robotView.rig.group);
    const { trance, robot, players } = match;
    const other = robot ?? players[1 - by];
    const [from, to] = [trance!.to, trance!.otherTo].map((x) => x * game.mirror);
    this.hand.set(from + this.way * 0.36, 0, 0.05);
    this.lotus.plant(from, to);
    this.there.set(other.x * game.mirror, 0, 0);
  }

  private end() {
    const { game } = this;
    this.time = 0;
    this.match = null;
    this.show(false);
    this.dim(0);
    if (game.scenery.place) game.scenery.place.group.visible = true;
  }

  private dim(share: number) {
    if (!share && !this.lit) return;
    this.lit = share > 0;
    this.game.stage.mixLight(MOONLIGHT, share);
  }

  /** Once the camera is in its place. */
  draw() {
    const { time, game, night, here, there, way } = this;
    if (!time) return;
    const { stage, scenery, clock, calm, match } = game;
    const actor = game.actors.find((one) => one!.player.index === this.by)!;
    here.copy(actor.root.position).setY(0);
    const { robot } = match;
    const other = robot ? game.robotView.rig.group : this.otherThan(actor).root;
    // once the water has let go of him, it stays where he was
    if (time < SCRIPT.release) there.copy(other.position).setY(0);
    if (time < SCRIPT.release + SPLASH) this.fall.copy(other.position).setY(0);
    if (time > SCRIPT.touch - 2 && time < SCRIPT.touch + 2) {
      actor.bones.RightHand.getWorldPosition(this.hand);
    }

    const { nightTo, release } = SCRIPT;
    const gone = time > nightTo + 1 && time < release + 4;
    scenery.place!.group.visible = !gone;
    night.reachTo(gone);
    const { darkness } = this;
    this.dim(darkness);
    night.group.visible = darkness > 0;
    this.lookAtTheSky(gone, calm);
    this.ripple();

    const { camera, canvas } = stage;
    const dot = (0.021 * canvas.height) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    this.mirages.draw(time, clock, here, there.x, way, calm);
    this.lotus.draw(time, clock, glide(time, release - 8, release + 14));
    this.petals.draw(time, clock, here.x, there, dot);
    this.pillar.draw(time, there, this.fall);
    this.verse.draw(time, here.x - way * 0.66);
    if (!night.group.visible) return;
    this.mirror.draw();
  }

  private otherThan(actor: Actor) {
    return this.game.actors.find((one) => one !== actor)!;
  }

  private lookAtTheSky(gone: boolean, calm: boolean) {
    const { time, here, there } = this;
    const { nightFrom, nightTo, moonFrom, moonTo, touch, strike, release, bloomFrom } = SCRIPT;
    const { uniforms } = this.night;
    const { aspect } = this.game.stage.camera;
    const dawns = time > release;
    uniforms.time.value = this.game.clock;
    uniforms.share.value = calm ? this.darkness : 1;
    const spread = dawns
      ? 1 - clamp((time - release - 4) / (DAWN - 4), 0, 1)
      : clamp((time - nightFrom) / (nightTo - nightFrom), 0, 1);
    uniforms.reach.value = gone || calm ? 1000 : 0.05 + 8.4 * spread ** 1.7;
    uniforms.start.value.copy(dawns ? there : here);
    const size = Math.min(0.112, 0.155 * aspect);
    const up = glide(time, moonFrom, moonTo);
    uniforms.moon.value.set(0, lerp(-size * 1.15, size * 1.04, up), size);
    uniforms.glow.value = 0.35 + 0.65 * up;
    uniforms.broken.value =
      0.9 * spell(time, touch + 6, strike + 4, strike + 8, release - 14) +
      0.8 * spell(time, release - 2, release + 6, release + 12, release + DAWN);
    uniforms.petal.value.set("#d87a90").multiplyScalar(glide(time, bloomFrom, bloomFrom + 60));
    const shines = spell(time, strike - 4, strike + 16, release - 4, release + 20);
    uniforms.foot.value.set(there.x, there.z, shines);
  }

  private ripple() {
    const { time, here, there, hand, night } = this;
    const { bloomFrom, touch, strike, release } = SCRIPT;
    const across = Math.max(0.2, Math.abs(there.x - hand.x)) / (strike - touch);
    const rings = [
      { at: here, from: 8, speed: 0.05, high: 0.5 },
      { at: here, from: bloomFrom + 6, speed: 0.024, high: 0.4 },
      { at: here, from: bloomFrom + 36, speed: 0.022, high: 0.34 },
      { at: hand, from: touch, speed: across, high: 1.15 },
      { at: there, from: strike, speed: 0.036, high: 1.3 },
      { at: this.fall, from: release + SPLASH, speed: 0.036, high: 1.5 },
    ];
    rings.forEach(({ at, from, speed, high }, i) => {
      const age = time - from;
      const strength = age > 0 ? high * Math.exp(-age * 0.014) : 0;
      night.ripple(i, { x: at.x, z: at.z, radius: age * speed, strength });
    });
  }
}

/** Clouds without a seam, for everything that flows. */
function noisePicture() {
  const texture = paint(256, 256, (g, size) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, size, size);
    weather(g, 1, { cells: 4, octaves: 5, seed: 23, tile: size });
  });
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
