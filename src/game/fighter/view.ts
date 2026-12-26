import { LOOKS, type Expression, type Look } from "../data/fighters";
import { clamp, ease, FRAME, lerp, PI } from "../math";
import { MISSED_GRAB, type Player } from "../sim/player";
import { MOON } from "../sim/trance";
import type { Phase } from "../types";
import type { Actor } from "./actor";
import type { FighterModel } from "./model";

/** They face their opponent, turned a little towards the camera. */
const FIGHTING_YAW = PI / 2 - 0.26;
/** Steps of the salute, after which they stand ready. */
const SALUTE = 72;

/** One shape of a face, on one of its meshes. */
interface FaceShape {
  influences: number[];
  index: number;
  name: string;
  /** Its name without the side. */
  pair: string;
}

type Pick = readonly [clip: string, seconds: number, fadeSteps: number];

/** Draws the fighter: where they stand, which animation plays and what face they pull. */
export class FighterView {
  private readonly shapes: FaceShape[];
  private readonly face: Expression = {};
  private showing = "";
  private untilBlink = 2;
  private yaw = FIGHTING_YAW;
  private facing = 1;
  /** How far they were from where they turned out to be, when an online match was corrected. It fades away. */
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
    const { actor } = this;
    this.place(seconds, alpha);
    // while he stands still, there is nothing between two steps
    const still = actor.frozen || actor.game.match.hitStop > 0;
    this.animate(still ? 0 : seconds, still ? 0 : alpha);
    if (!actor.frozen) this.pullFace(seconds);
    this.model.root.updateMatrixWorld(true);
  }

  /** @param metres how far they have just jumped to the right place, sideways */
  slipBy(metres: number) {
    this.slip = clamp(this.slip + metres, -0.4, 0.4);
  }

  private place(seconds: number, alpha: number) {
    const { actor, model } = this;
    const { player, game, depth, facing } = actor;
    const { phase, shop, mirror } = game;
    this.slip *= Math.exp(-seconds * 14);
    let x = (lerp(player.previousX, player.x, alpha) + this.slip) * mirror;
    let y = lerp(player.previousY, player.y, alpha);
    // whoever is thrown turns over about the hips
    const thrown = player.state === "held" || player.state === "knock";
    const tilt = thrown ? -player.tilt * 2 * PI * facing : 0;
    if (tilt) {
      const hips = player.fighter.tall[0] * 0.53;
      x += Math.sin(tilt) * hips;
      y += (1 - Math.cos(tilt)) * hips;
    }
    model.root.position.set(x, y, depth - (player.state === "held" ? 0.05 : 0));
    model.root.rotation.z = tilt;
    model.root.scale.x = facing;
    // turning round, they show their face to the camera for a moment
    if (this.facing !== facing) {
      this.facing = facing;
      if (player.y < 0.05 && phase !== "title") this.yaw = -this.yaw;
    }
    let yaw = FIGHTING_YAW;
    if (player.state === "win") yaw = lerp(FIGHTING_YAW, 0.35, smooth(player.frame / 20));
    else if (phase === "title") yaw = 0.9;
    else if (phase === "shop") yaw = shop.tab === "gear" ? 0.8 : 0.42;
    this.yaw = lerp(this.yaw, yaw, 1 - Math.exp(-seconds * (phase === "fight" ? 20 : 7)));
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
    const change = (seconds * 60) / fadeSteps;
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
    const { player, clock } = this.actor;
    const { clips } = this.model;
    const { state, move, low, stun } = player;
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
    /** Plays the whole clip, however long a hit holds them. */
    const during = (clip: string, steps: number, fade = 2) =>
      once(clip, (frame * clips[clip].length) / FRAME / Math.max(1, steps), fade);
    switch (state) {
      case "attack":
        if (move === MOON) return once(MOON.clip, frame, 10);
        return once(move!.clip, attackTime(player, frame), move!.rank === 4 ? 4 : 3);
      case "walk":
        return loop(`Walk${held}`, player.strides * clips.Walk.length);
      case "dash":
        return player.dashesAhead ? once("Dash", frame, 3) : once("DashBack", frame, 3);
      case "duck":
        return loop(`Duck${held}`, clock, 5);
      case "guard":
        return low ? loop("GuardLow", clock, 4) : loop(`Guard${held}`, clock, 4);
      case "guardhit":
        return during(low ? "GuardLowHit" : "GuardHit", stun);
      case "air": {
        const share = Math.abs(player.vy) / player.fighter.jump[0];
        const at = player.vy > 0 ? 12 * (1 - share) : 12 + 18 * share;
        return once(`Air${held}`, clamp(at, 0, 30), 4);
      }
      case "land":
        return once(`Land${held}`, frame, 2);
      case "hit":
        return during(low ? "HitLow" : player.hitHigh ? "HitHigh" : "HitBody", Math.max(stun, 16));
      case "held":
        return loop("Held", clock, 3);
      case "adrift":
        return loop("Adrift", frame / 60, 16);
      case "knock":
        return once("Knock", frame, 2);
      case "sit":
        return loop("Down", clock, 6);
      case "getup":
        return once("GetUp", frame, 2);
      case "bow":
        if (frame < SALUTE) return once("Salute", frame, 8);
        break;
      case "win":
        return once("Win", frame, 8);
    }
    return loop(`Stance${held}`, clock);
  }

  /** What their face says. */
  get look() {
    const { player, game } = this.actor;
    return lookFor(player, game.phase, game.match.padded);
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

const smooth = (share: number) => ease.inOut(clamp(share, 0, 1));

/** Where an attack's clip is. Whoever has grabbed at nothing takes his hands back the way they came. */
function attackTime({ move, holding, hitsLanded }: Player, frame: number) {
  const { rate, active, grab } = move!;
  if (!grab || holding || hitsLanded || frame <= active[1]) return frame * rate;
  return active[1] * (1 - smooth((frame - active[1]) / MISSED_GRAB)) * rate;
}

/** The face that goes with what a fighter is doing. */
function lookFor({ state, frame, move, hp }: Player, phase: Phase, playful: boolean): Look {
  if (state === "adrift") return playful ? "smile" : "dream";
  if (state === "attack") {
    if (move === MOON) return frame < 52 || (frame > 146 && frame < 204) ? "dream" : "calm";
    return frame < move!.active[1] + 6 ? "shout" : "focus";
  }
  // among friends it is only funny
  if (playful && ["hit", "knock", "getup"].includes(state)) return "laugh";
  if (state === "hit" || state === "held" || (state === "knock" && frame < 30)) return "ouch";
  if (state === "guard" || state === "guardhit") return "brace";
  if (state === "sit" || state === "knock" || state === "getup") return playful ? "smile" : "dizzy";
  if (state === "win") return playful ? "laugh" : "smile";
  if (phase === "title" || phase === "shop" || state === "bow") return "calm";
  return hp < 30 ? "tired" : "focus";
}
