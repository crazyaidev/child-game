import { FIGHTERS } from "../data/fighters";
import type { PaddedGearId } from "../data/gear";
import type { Move } from "../data/moves";
import { FRAME } from "../math";
import type { Facing, FighterId } from "../types";
import { Input } from "./input";
import type { Match } from "./match";
import type { Player } from "./player";
import type { Shot } from "./shots";
import type { Target } from "./target";
import { drainAt, TRANCE_DAMAGE } from "./trance";

export type PlayerState =
  | "stance"
  | "walk"
  | "dash"
  | "duck"
  | "guard"
  | "guardhit"
  | "attack"
  | "air"
  | "land"
  | "hit"
  /** In somebody's hands, about to be thrown. */
  | "held"
  /** Carried by the water, see `trance.ts`. */
  | "adrift"
  | "knock"
  | "getup"
  | "sit"
  | "bow"
  | "win";

/** Where a hit comes in. Low ones have to be guarded ducking, and the ones from above standing. */
type Height = "low" | "mid" | "above";

/** A hit from a robot, on its way to a player. */
export interface Blow {
  damage: number;
  stun: number;
  push: number;
  height: "high" | "mid" | "low";
  heavy?: boolean;
  knocksDown?: boolean;
}

/** What it comes from. It learns whether it has landed. */
export interface Striker {
  x: number;
  vx: number;
  landed?: boolean;
  stagger?(steps: number): void;
}

const GRAVITY = 8.6;
/** Nothing can be done to them in these. */
const OUT_OF_REACH: readonly PlayerState[] = ["knock", "getup", "sit", "win", "adrift"];
/** From these they can put up their guard. */
const ON_GUARD: readonly PlayerState[] = ["stance", "walk", "duck", "guard", "guardhit"];
/** From these nobody can pull them away: they lie down, or are still shaking off a hit. */
const NO_HOLD: readonly PlayerState[] = ["hit", "guardhit", "held", "air", "dash"];

/** What each hit of a combo still does, compared with the first one. */
const FADING = [1, 1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.42, 0.36, 0.3];
/** After this many hits in a row they fall over, so nobody gets stuck. */
const COMBO_LIMIT = 12;
/** Hits that somebody who flies through the air can still take. */
const JUGGLES = 3;
/** Steps in which somebody who is grabbed can grab back, and get out of it. */
const ESCAPE = 9;
/** Hit in the middle of an attack of their own. */
const COUNTER = { damage: 1.2, stun: 7 };
/** Share of the damage of a special move that gets through a guard. */
const THROUGH_GUARD = 0.12;

/** In a padded bout, which is any with the boy in it. */
const PADDED_BOUT = {
  comboLimit: 4,
  /** Share of the usual damage, so that nobody has to pick the same gear. */
  damage: { stick: 0.84, staff: 0.88, shield: 0.7, bags: 1.1, fan: 0.95 } as Record<
    PaddedGearId,
    number
  >,
};

/** The part of a player that stands, falls, guards and gets hit. */
export abstract class Body implements Target {
  x = -0.55;
  y = 0;
  vx = 0;
  vy = 0;
  /** Where they were one step ago, so drawing can glide between steps. */
  previousX = -0.55;
  previousY = 0;
  facing: Facing = 1;
  hp = 100;
  /** Fills up with every hit. 100 is a super move. */
  power = 0;

  state: PlayerState = "stance";
  /** Steps since they entered this state. */
  frame = 0;
  move: Move | null = null;
  /** Goes up with every attack, so robots react to each one only once. */
  attackCount = 0;
  /** How often this attack has touched somebody. */
  hitsLanded = 0;
  /** They hold somebody, and are about to throw him. */
  holding = false;
  /** Nothing hurts them for this many steps. */
  safeFor = 0;
  stun = 0;
  hitHigh = false;
  /** They guard, or were hit, ducking. */
  low = false;
  /** How far they are tipped over while somebody throws them, in turns. */
  tilt = 0;
  /** A light hit has already bounced off this attack. */
  private shrugged = false;
  /** Hits taken while flying through the air. */
  private juggled = 0;
  /** Steps left to get out of somebody's hands. */
  private escapeFor = 0;

  /** Hits in a row, and how many steps are left for the next one. */
  combo = 0;
  comboTimer = 0;
  bestCombo = 0;
  roundCombo = 0;
  /** Hits that landed on a guard this round. */
  guarded = 0;
  /** Points of damage dealt this match. */
  dealt = 0;

  input = new Input();

  constructor(
    protected readonly match: Match,
    /** Their place in the match: 0 or 1. */
    readonly index: number,
    public fighterId: FighterId,
  ) {}

  /** What they answer a caught attack with. */
  protected abstract answer(move: Move): void;

  /* ---------------- how they stand ---------------- */

  get fighter() {
    return FIGHTERS[this.fighterId];
  }

  /** No wind left. */
  get out() {
    return this.hp <= 0;
  }

  go(state: PlayerState) {
    this.state = state;
    this.frame = 0;
    if (state !== "attack") this.holding = false;
    this.shrugged = false;
  }

  /** Back on their mark, unhurt and standing. */
  protected stand(x: number, facing: Facing) {
    Object.assign(this, { x, previousX: x, y: 0, previousY: 0, vx: 0, vy: 0, facing });
    this.hp = 100;
    this.safeFor = 0;
    this.move = null;
    this.low = false;
    this.combo = this.comboTimer = this.roundCombo = this.guarded = 0;
    this.tilt = this.juggled = this.escapeFor = 0;
    this.go("stance");
  }

  get height() {
    const { state, move, frame } = this;
    const [standing, ducking] = this.fighter.tall;
    if (state === "knock") return standing * 0.45;
    if (state === "duck" || (this.low && (state === "guard" || state === "guardhit"))) {
      return ducking;
    }
    if (state !== "attack") return standing;
    const { stoops, crouch } = move!;
    if (stoops && frame >= stoops[0] && frame <= stoops[1]) return stoops[2];
    return crouch ? ducking : standing;
  }

  get halfWidth() {
    return this.fighter.halfWidth;
  }

  get girth() {
    return this.halfWidth;
  }

  get middle() {
    return this.y + this.fighter.tall[0] * 0.5;
  }

  /** A height on their own body, as a share of it. */
  private up(share: number) {
    return this.y + this.fighter.tall[0] * share;
  }

  get inTheWay() {
    return !OUT_OF_REACH.includes(this.state);
  }

  /** The last hit still holds them, so the next one makes a combo. */
  get reeling() {
    return ["hit", "held"].includes(this.state) || this.flying;
  }

  private get flying() {
    return this.state === "knock" && this.y > 0.03;
  }

  /* ---------------- falling ---------------- */

  /** @param softly without going down on their knees */
  protected fall(softly = false) {
    const { fx } = this.match;
    this.y += this.vy * FRAME;
    this.vy -= GRAVITY * FRAME;
    if (this.y > 0 || this.vy >= 0) return;
    this.y = 0;
    this.vy = 0;
    fx.sound("land");
    fx.dust(this.x, 3, 0.4);
    if (softly) return;
    this.move = null;
    this.go("land");
  }

  /** @param lift how fast they go up */
  protected fallOver(away: number, push: number, lift = 1.5) {
    const already = this.flying || ["held", "adrift"].includes(this.state);
    this.move = null;
    this.go("knock");
    // somebody who is off the floor already doesn't stagger first
    if (already) this.frame = 8;
    this.vx = away * push;
    this.vy = lift;
    if (this.y <= 0) this.y = 0.001;
  }

  /** Over backwards, and onto the floor. */
  protected tumble() {
    const { fx } = this.match;
    this.vx *= this.y > 0 ? 0.985 : 0.8;
    // half turned over already, they go all the way round
    this.tilt = this.tilt > 0.25 ? 1 - (1 - this.tilt) * 0.86 : this.tilt * 0.8;
    if (this.y > 0) {
      this.vy -= GRAVITY * FRAME;
      this.y = Math.max(0, this.y + this.vy * FRAME);
      if (this.y > 0) this.frame = Math.min(this.frame, 13);
      else {
        this.frame = 16;
        this.juggled = 0;
        fx.sound("land");
        fx.dust(this.x - this.facing * 0.06, 7, 0.8);
        fx.shake(5);
      }
    }
    if (this.frame >= 48) this.go(this.out ? "sit" : "getup");
  }

  /** Fills the bar for the super move: a little for every hit, and more for hard ones. */
  gain(amount: number, extra = 0) {
    this.power = Math.min(100, this.power + amount + extra);
  }

  /** @param steps how long there is to land the next hit */
  addToCombo(steps: number) {
    this.combo++;
    this.comboTimer = steps;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.roundCombo = Math.max(this.roundCombo, this.combo);
  }

  /* ---------------- guarding ---------------- */

  /** Whether they hold the stick away from whoever comes from the other side. */
  protected holdsAway(away: number) {
    return this.input.direction === away;
  }

  /** Whether their guard is up, and where it has to be. */
  private guards(height: Height, away: number) {
    const { state, input, match } = this;
    if (!ON_GUARD.includes(state)) return false;
    // once the guard is up, it stays up for as long as hits keep coming
    if (state !== "guardhit" && !this.holdsAway(away)) return false;
    if (match.easyGuard || height === "mid") return true;
    return input.held.down === (height === "low");
  }

  private brace(pushed: number, steps: number) {
    const { fx } = this.match;
    this.low = this.input.held.down;
    this.go("guardhit");
    this.stun = steps;
    this.vx = pushed;
    const at = { x: this.x + this.facing * 0.2, y: this.up(this.low ? 0.42 : 0.72) };
    fx.sound("block");
    fx.emit("flash", { ...at, z: 0.28, from: 0.12, to: 0.24, life: 7, tint: "#cdeee6" });
    fx.emit("ring", { ...at, from: 0.1, to: 0.34, life: 10, tint: "#cdeee6" });
  }

  /** The attack they are in the middle of catches whatever comes now. */
  private get catching() {
    const { state, move, frame } = this;
    if (state !== "attack" || !move!.catches) return false;
    const [from, to] = move!.catches;
    return frame >= from && frame <= to;
  }

  private catchHit(from: { stagger?(steps: number): void }) {
    const { match, move } = this;
    from.stagger?.(34);
    match.hitStop = 12;
    match.fx.sound("block");
    match.fx.burst(this.x + this.facing * 0.24, this.up(0.66), 6, true);
    match.fx.say("Caught", this.index);
    this.answer(move!);
  }

  /** Can't do anything for a moment. */
  stagger(steps: number) {
    this.move = null;
    this.go("hit");
    this.stun = steps;
    this.hitHigh = true;
    this.low = false;
    this.vx = 0;
  }

  /* ---------------- being hit by a robot ---------------- */

  /** @param low where the stars fly: at their feet, or at their chest */
  hurt(blow: Blow, from: Striker, low = false) {
    const { match } = this;
    const { fx } = match;
    if (this.safeFor > 0 || OUT_OF_REACH.includes(this.state)) return;
    const away = Math.sign(this.x - from.x) || -this.facing;
    if (this.guards(blow.height === "low" ? "low" : "mid", away)) {
      this.blockRobot(blow, from, away);
      return;
    }
    if (this.catching && from.stagger) {
      this.catchHit(from);
      return;
    }

    const damage = Math.round(blow.damage * match.robotLevel.damage * this.fighter.takes);
    this.hp = Math.max(0, this.hp - damage);
    from.landed = true;
    this.gain(6);
    this.combo = 0;
    match.hitStop = blow.heavy ? 9 : 6;
    fx.shake(blow.heavy ? 9 : 4);
    fx.sound("ouch");
    const x = this.x - away * 0.08;
    const y = this.up(low ? 0.16 : 0.64);
    if (this.fighterId === "kid") {
      // the wooden men wrap their hands before they meet the boy
      fx.sound(blow.heavy ? "padHeavy" : "pad");
      fx.emit("cloud", { x, y, z: 0.3, from: 0.12, to: blow.heavy ? 0.46 : 0.3, life: 12 });
    } else {
      fx.sound(blow.heavy ? "heavy" : "hit");
      fx.burst(x, y, blow.heavy ? 8 : 5, blow.heavy);
    }

    const shrugsOff =
      this.hp > 0 &&
      this.state === "attack" &&
      this.move?.tough &&
      !blow.heavy &&
      !blow.knocksDown &&
      this.frame <= this.move.active[1];
    if (shrugsOff) {
      match.hitStop = 4;
      return;
    }

    if (blow.knocksDown || this.hp <= 0 || this.y > 0.02) {
      this.fallOver(away, Math.max(1.2, blow.push));
    } else {
      this.low = this.state === "duck" || (this.low && this.state === "guard");
      this.move = null;
      this.go("hit");
      this.stun = blow.stun;
      this.vx = away * blow.push;
      this.hitHigh =
        blow.height !== "low" && (blow.height === "high" || this.attackCount % 2 === 1);
      this.attackCount++;
    }
    if (this.hp <= 0) match.playerOut(this.index);
  }

  private blockRobot(blow: Blow, from: Striker, away: number) {
    const { match } = this;
    const damage = Math.ceil(blow.damage * match.robotLevel.damage * 0.15);
    this.hp = Math.max(1, this.hp - damage);
    from.landed = true;
    from.vx = -away * 0.5;
    this.brace(away * (blow.push * 0.55 + 0.35), 14);
    match.hitStop = 5;
    this.gain(3);
  }

  /* ---------------- being hit by the other player ---------------- */

  takeHit(move: Move, by: Player, shot?: Shot) {
    const { match, state } = this;
    const { fx, padded } = match;
    const juggles = this.flying && !padded && this.juggled < JUGGLES;
    if (match.phase !== "fight" || this.safeFor > 0) return;
    if (OUT_OF_REACH.includes(state) && !juggles) return;
    const away = shot ? shot.direction : Math.sign(this.x - by.x) || by.facing;
    const y = shot ? shot.y : by.y + (move.height[0] + move.height[1]) / 2;
    const x = this.x - away * this.halfWidth * 0.7;

    const guarding = this.guards(move.low ? "low" : move.overhead ? "above" : "mid", away);
    if (guarding && !move.breaksGuard) {
      this.blockHit(move, by, away, !!shot);
      return;
    }
    if (this.catching && !shot && move.rank < 4) {
      this.catchHit(by);
      return;
    }

    if (!this.reeling) by.combo = 0;
    by.addToCombo(70);
    const countered = state === "attack" && this.frame <= this.move!.active[1];
    const share = padded ? PADDED_BOUT.damage[(shot?.gear ?? by.hand) as PaddedGearId] : 1;
    const scaled =
      move.damage *
      share *
      FADING[Math.min(by.combo, FADING.length) - 1] *
      this.fighter.takes *
      (countered && !padded ? COUNTER.damage : 1);
    const damage = Math.max(1, Math.round(scaled));
    this.hp = Math.max(0, this.hp - damage);
    by.dealt += damage;
    if (move.rank < 4) by.gain(4, damage * 0.7);
    this.gain(3, damage * 0.4);
    this.combo = 0;
    this.showHit(move, x, y, shot?.tint);

    if (this.shrugsOff(move)) {
      this.shrugged = true;
      return;
    }
    if (guarding) {
      fx.say("Guard broken", by.index, 110);
      this.stagger(44);
      this.vx = away * 0.4;
      return;
    }
    if (countered && !padded && by.combo === 1) fx.say("Counter hit", by.index);
    const limit = padded ? PADDED_BOUT.comboLimit : COMBO_LIMIT;
    if (this.flying) this.juggled++;
    const enough = by.combo >= limit && move.rank < 4;
    if (this.out || move.lift || this.y > 0.02 || enough) {
      const push = Math.min(2.3, Math.abs(move.push));
      this.fallOver(away, padded ? Math.max(1.2, push) : push, move.lift);
    } else {
      this.low = state === "duck" || (this.low && ["guard", "guardhit", "hit"].includes(state));
      this.move = null;
      this.go("hit");
      const more = countered && !padded ? COUNTER.stun : 0;
      this.stun = Math.max(12, move.stun + more - (padded ? 2 : 1) * by.combo);
      this.hitHigh = y > this.up(0.62);
      this.vx = away * Math.abs(move.push);
    }
    if (!shot) this.pushBack(by, away, Math.abs(move.push));
    if (this.out) match.playerOut(this.index);
  }

  /** At the edge, whoever hits them has to step back instead. */
  private pushBack(by: Player, away: number, push: number) {
    if (this.match.atEdge(this.x, away)) by.vx = -away * push * 0.9;
  }

  /** A light hit doesn't stop a tough attack, but only once. */
  private shrugsOff(move: Move) {
    const { state, frame, match } = this;
    if (state !== "attack" || !this.move!.tough || this.out || this.shrugged) return false;
    return !match.padded && move.rank < 3 && !move.lift && frame <= this.move!.active[1];
  }

  private blockHit(move: Move, by: Player, away: number, thrown: boolean) {
    const { match } = this;
    const push = Math.abs(move.push);
    const steps = Math.min(20, Math.max(10, Math.round(move.stun * 0.68)));
    this.brace(away * push * 0.7, steps);
    if (!thrown) {
      by.vx = -away * 0.5;
      this.pushBack(by, away, push);
    }
    match.hitStop = 4;
    const damage = move.rank > 2 ? Math.max(1, Math.round(move.damage * THROUGH_GUARD)) : 0;
    this.hp = Math.max(1, this.hp - damage - (match.padded ? 1 : 0));
    this.gain(4);
    by.gain(2);
    by.guarded++;
  }

  private showHit(move: Move, x: number, y: number, tint?: string) {
    const { match } = this;
    const { fx } = match;
    const big = move.rank > 1 || !!move.air;
    match.hitStop = move.hitStop;
    fx.sound(move.sound);
    // padded gear leaves no sparks
    if (match.padded)
      fx.emit("cloud", { x, y, z: 0.3, from: 0.12, to: big ? 0.46 : 0.3, life: 12 });
    else fx.burst(x, y, big ? 8 : 4, big);
    if (move.effect) fx.impact(move.effect, x, y, big ? 9 : 4, tint);
    fx.shake(big ? 6 : 2);
    fx.stir(big ? 1 : 0.4);
  }

  /* ---------------- in somebody's hands ---------------- */

  get graspable() {
    if (this.safeFor > 0 || this.y > 0.01) return false;
    return !OUT_OF_REACH.includes(this.state) && !NO_HOLD.includes(this.state);
  }

  /** Somebody has got hold of them. */
  seize(by: Player) {
    const { grab } = by.move!;
    const own = this.state === "attack" ? this.move! : null;
    // both reached for each other at the same time
    const both = !!own?.grab && this.frame <= own.active[1];
    this.move = null;
    this.go("held");
    this.facing = -by.facing as Facing;
    this.vx = this.vy = 0;
    this.tilt = 0;
    this.escapeFor = grab!.firm ? 0 : ESCAPE;
    if (both && !grab!.firm) this.escape();
  }

  /** While they are held. */
  protected struggle() {
    if (this.escapeFor <= 0) return;
    this.escapeFor--;
    if (this.input.wish !== "throw") return;
    this.input.takeWish();
    this.escape();
  }

  /** They push each other away. */
  private escape() {
    const { match } = this;
    const by = match.players[1 - this.index];
    for (const player of [this, by] as const) {
      player.stagger(16);
      player.hitHigh = false;
      player.vx = -player.facing * 1.4;
    }
    match.hitStop = 6;
    match.fx.sound("block");
    match.fx.burst((this.x + by.x) / 2, this.up(0.6), 5);
    match.fx.say("Escaped", this.index);
    match.fx.say("Escaped", by.index);
  }

  carry(x: number, y: number, tilt: number) {
    this.x = x;
    this.y = y;
    this.tilt = tilt;
  }

  letFly(move: Move, by: Player) {
    const { match } = this;
    const away = Math.sign(move.push) * by.facing;
    if (match.phase !== "fight") {
      this.fallOver(away, Math.abs(move.push), move.lift);
      return;
    }
    by.combo = 0;
    by.addToCombo(70);
    const damage = Math.round(move.damage * this.fighter.takes);
    this.hp = Math.max(0, this.hp - damage);
    by.dealt += damage;
    by.gain(8, damage * 0.5);
    this.gain(4, damage * 0.4);
    this.combo = 0;
    this.showHit(move, this.x, this.up(0.5));
    this.fallOver(away, Math.abs(move.push), move.lift);
    if (this.out) match.playerOut(this.index);
  }

  /* ---------------- in the water ---------------- */

  float(x: number, y: number, lifted: boolean) {
    this.x = x;
    this.y = y;
    if (!lifted) return;
    if (this.state === "adrift") this.frame++;
    else {
      this.move = null;
      this.vx = this.vy = this.tilt = 0;
      this.go("adrift");
    }
  }

  drain(step: number, by: Player) {
    const lost = drainAt(step, TRANCE_DAMAGE * this.fighter.takes);
    this.hp = Math.max(0, this.hp - lost);
    by.dealt += lost;
    this.gain(lost * 0.4);
  }

  drop(by: Player, softly: boolean) {
    this.combo = 0;
    if (!softly) this.fallOver(by.facing, 0.5, 0);
    else if (this.out) this.fallOver(by.facing, 0.6, 0.6);
    else this.go("land");
    if (this.out) this.match.playerOut(this.index);
  }
}
