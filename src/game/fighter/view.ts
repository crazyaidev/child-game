import { LOOKS, type Expression, type Look } from "../data/fighters";
import { clamp, FRAME, lerp, PI } from "../math";
import type { Player } from "../sim/player";
import type { Phase } from "../types";
import type { Actor } from "./actor";
import type { FighterModel } from "./model";

/** He faces his opponent, turned a little towards the camera. */
const FIGHTING_YAW = PI / 2 - 0.26;

/** One shape of his face, on one of its meshes. */
interface FaceShape {
  influences: number[];
  index: number;
  name: string;
  /** Its name without the side. */
  pair: string;
}

type Pick = readonly [clip: string, seconds: number, fadeSteps: number];

/** Draws the fighter: where he stands, which animation plays and what face he pulls. */
export class FighterView {
  private readonly shapes: FaceShape[];
  private readonly face: Expression = {};
  private showing = "";
  private untilBlink = 2;
  private yaw = FIGHTING_YAW;
  /** How far he was from where he turned out to be, when an online match was corrected. It fades away. */
  private slip = 0;

  constructor(
    private readonly actor: Actor,
    readonly model: FighterModel,
  ) {
    this.shapes = model.faces.flatMap((mesh) =>
      Object.entries(mesh.morphTargetDictionary!).map(([name, index]) => ({
        influences: mesh.morphTargetInfluences!,
        index,
        name,
        pair: name.replace(/(Left|Right)$/, ""),
      })),
    );
    for (const { name } of this.shapes) this.face[name] = 0;
  }

  /** @param alpha how far the screen is between two steps of the fight */
  update(seconds: number, alpha: number) {
    this.place(seconds, alpha);
    this.animate(seconds, alpha);
    this.pullFace(seconds);
    this.model.root.updateMatrixWorld(true);
  }

  /** @param metres how far he has just jumped to the right place, sideways on the mat */
  slipBy(metres: number) {
    this.slip = clamp(this.slip + metres, -0.4, 0.4);
  }

  private place(seconds: number, alpha: number) {
    const { actor, model } = this;
    const { player, game, depth } = actor;
    const { phase, shop, mirror } = game;
    this.slip *= Math.exp(-seconds * 14);
    model.root.position.set(
      (lerp(player.previousX, player.x, alpha) + this.slip) * mirror,
      lerp(player.previousY, player.y, alpha),
      depth,
    );
    model.root.scale.x = actor.facing;
    let yaw = FIGHTING_YAW;
    if (player.state === "win") yaw = 0.12;
    else if (phase === "title") yaw = 0.95;
    else if (phase === "shop") yaw = shop.tab === "gear" ? 0.8 : 0.42;
    this.yaw = lerp(this.yaw, yaw, 1 - Math.exp(-seconds * 7));
    model.figure.rotation.y = this.yaw + (phase === "shop" ? shop.turnBy(seconds) : 0);
  }

  private animate(seconds: number, alpha: number) {
    const { clips, mixer } = this.model;
    const [name, time, fadeSteps] = this.pickClip(alpha);
    const clip = clips[name];
    if (this.showing !== name) {
      this.showing = name;
      if (clip.weight < 0.05) clip.weight = 0.001;
    }
    clip.action.time = time;
    const change = ((seconds * 60) / fadeSteps) * (this.actor.game.match.hitStop > 0 ? 0 : 1);
    let total = 0;
    for (const key in clips) {
      clips[key].weight = clamp(clips[key].weight + (key === name ? change : -change), 0, 1);
      total += clips[key].weight;
    }
    for (const key in clips) {
      const share = total ? clips[key].weight / total : key === name ? 1 : 0;
      clips[key].action.setEffectiveWeight(share);
    }
    mixer.update(0);
  }

  private pickClip(alpha: number): Pick {
    const { player, game, clock } = this.actor;
    const { clips } = this.model;
    const { state, move } = player;
    const frame = player.frame + alpha;
    const held = player.holdsGear ? "T" : "";
    const loop = (clip: string, seconds: number, fade = 7): Pick => {
      const { length } = clips[clip];
      return [clip, ((seconds % length) + length) % length, fade];
    };
    const once = (clip: string, at: number, fade = 4): Pick => [
      clip,
      clamp(at * FRAME, 0, clips[clip].length - 1e-4),
      fade,
    ];
    switch (state) {
      case "attack":
        return once(move!.clip, frame * move!.rate, move!.super ? 4 : 3);
      case "walk":
        return loop(`Walk${held}`, player.strides * clips.Walk.length);
      case "duck":
        return loop(`Duck${held}`, clock, 5);
      case "guard":
        return loop(`Guard${held}`, clock, 4);
      case "guardhit":
        return once("GuardHit", frame, 2);
      case "air": {
        const rising = player.vy > 0;
        const share = Math.abs(player.vy) / 3.05;
        const at = rising ? clamp(12 * (1 - share), 0, 12) : 12 + clamp(18 * share, 0, 18);
        return once(`Air${held}`, at, 4);
      }
      case "land":
        return once(`Land${held}`, frame, 2);
      case "hit": {
        const length = player.hitHigh ? 18 : 22;
        const at = (Math.min(frame, length) * length) / Math.max(player.stun, 18);
        return once(player.hitHigh ? "HitHigh" : "HitBody", at, 2);
      }
      case "knock":
        return once("Knock", frame, 2);
      case "sit":
        return loop("Sit", clock);
      case "bubble":
        return loop("Sit", clock * 1.6, 5);
      case "getup":
        return once("GetUp", frame, 2);
      case "bow":
        return once("Bow", frame, 8);
      case "win":
        return loop(game.match.round === 2 ? "Disco" : "HandsUp", frame * FRAME);
    }
    if (game.phase === "shop" && game.shop.tab === "outfits") return loop("Groove", clock, 8);
    return loop(`Stance${held}`, clock);
  }

  /** What his face says. */
  get look() {
    const { player, game } = this.actor;
    return lookFor(player, game.phase, game.match.toysOnly);
  }

  private pullFace(seconds: number) {
    const { face, actor } = this;
    const { look } = this;
    const wanted = actor.player.fighter.looks[look] ?? LOOKS[look];
    const quick = look === "ouch" || look === "shout";
    const speed = 1 - Math.exp(-seconds * (quick ? 30 : 13));
    this.untilBlink -= seconds;
    if (this.untilBlink < -0.12) this.untilBlink = 1.6 + Math.random() * 2.6;

    const targets: Expression = {};
    for (const { name, pair } of this.shapes) targets[name] = wanted[name] ?? wanted[pair] ?? 0;
    for (const name in targets) face[name] += (targets[name] - face[name]) * speed;
    for (const { influences, index, name } of this.shapes) {
      let weight = face[name];
      if (this.untilBlink < 0 && name.startsWith("eyeBlink")) {
        weight = Math.max(weight, 1 - (face[name.replace("Blink", "Squint")] || 0));
      }
      influences[index] = weight;
    }
  }
}

/** The face that goes with what a fighter is doing. */
function lookFor(
  { state, frame, move, fighterId, hp }: Player,
  phase: Phase,
  playful: boolean,
): Look {
  if (state === "attack") {
    if (move!.shot === "bubble" && fighterId === "kid") return "blow";
    return frame < move!.active[1] + 6 ? "shout" : "focus";
  }
  // a pillow from a friend is only funny
  if (playful && ["hit", "knock", "getup", "bubble"].includes(state)) return "laugh";
  if (state === "hit" || (state === "knock" && frame < 30)) return "ouch";
  if (state === "guard" || state === "guardhit") return "brace";
  if (state === "sit" || state === "knock" || state === "getup") return playful ? "smile" : "dizzy";
  if (state === "win") return "laugh";
  if (phase === "title" || phase === "shop" || state === "bow") return "smile";
  return hp < 30 ? "tired" : "focus";
}
