import { AMMO_IDS, fullAmmo, GEAR, noRefill } from "../data/gear";
import { GEAR_MOVES, TRICKS } from "../data/gear-moves";
import type { Move, Special, Specials } from "../data/moves";
import { boxHits, clamp, FRAME, lerp } from "../math";
import type { Action, Button, Facing, FighterId, GearId } from "../types";
import { Body, type PlayerState } from "./body";
import { cordOut } from "./cord";
import { BUTTONS, Input, type InputBits, type Wish } from "./input";
import type { Match } from "./match";
import { loadState, saveState, type State } from "./state";
import { MOON } from "./trance";

export type { PlayerState } from "./body";

/** What is in their hand. */
export type Hand = GearId | "bare";
export const gearIn = (hand: Hand) => (hand === "bare" ? undefined : GEAR[hand]);

/** Steps a dash takes: ahead, and back. */
const DASH = [17, 21] as const;
/** From this step of a dash ahead they can do something else. */
const DASH_OPEN = 7;
/** After an attack has ended, a chain can still go on for this many steps. */
const CHAIN_WAITS = 12;
/** Until this frame, a light punch or kick can still turn into a throw. */
const SECOND_THOUGHTS = 4;
/** Steps to recover after grabbing at nothing. */
export const MISSED_GRAB = 24;
/** Everything stands still for this many steps when a super move begins. */
export const SUPER_PAUSE = 38;

/** They can do whatever they want in these. */
const FREE: readonly PlayerState[] = [
  "stance",
  "walk",
  "dash",
  "duck",
  "guard",
  "guardhit",
  "attack",
  "land",
];

const isButton = (action: Action): action is Button => BUTTONS.includes(action as Button);

/** A fighter with somebody at the controls. */
export class Player extends Body {
  /** Turns of the walking animation. */
  strides = 0;
  /** The way they dash. */
  private dashing: Facing = 1;
  /** Steps their guard still stays up without anything coming. */
  private wary = 0;

  hand: Hand = "bare";
  bag: Hand[] = ["bare"];
  /** What they will take out as soon as they can. */
  wanted: Hand | null = null;
  ammo = fullAmmo();
  refill = noRefill();

  private lastMove: Move | null = null;
  /** Steps left in which the next press still chains on. */
  private chainFor = 0;
  /** The gear on its cord is on its way back. */
  private returning = false;

  /** Steps until they are back on their feet, when their partner fights on without them. */
  backIn = 0;
  /** They have done the technique that is on no list. It works once in a round. */
  private entranced = false;

  constructor(match: Match, index: number, fighterId: FighterId) {
    super(match, index, fighterId);
  }

  save() {
    return { ...saveState(this, ["match", "index", "input"]), input: saveState(this.input, []) };
  }

  load({ input, ...state }: ReturnType<Player["save"]>) {
    loadState(this, state as State);
    loadState(this.input, input);
  }

  /** Back on their mark, unhurt and standing. */
  reset(x: number, facing: Facing = 1) {
    this.stand(x, facing);
    this.lastMove = null;
    this.chainFor = this.wary = this.backIn = 0;
    this.entranced = false;
  }

  /** Everything loaded, and the first thing from the bag in their hand. */
  pack(bag: Hand[], first?: Hand) {
    this.ammo = fullAmmo();
    this.refill = noRefill();
    this.wanted = null;
    this.bag = bag;
    if (first) this.hand = first;
    else if (this.hand === "bare" || !bag.includes(this.hand)) {
      this.hand = bag.find((hand) => hand !== "bare") ?? "bare";
    }
  }

  /* ---------------- input ---------------- */

  /** What their player asked for since the last step. */
  listen(bits: InputBits) {
    const { input } = this;
    input.hold(bits);
    for (const action of Input.pressed(bits)) {
      if (action === "up") input.wantToJump();
      const wish = this.wishFrom(action);
      if (wish) input.want(wish);
    }
    if (Input.trance(bits) && this.match.knowsTrance(this.index)) input.wantTrance();
    const swap = Input.swap(bits);
    if (swap === "next") this.swapTo();
    else if (swap !== null && this.bag[swap]) this.swapTo(this.bag[swap]);
  }

  /** What they mean by a button, together with where the stick has just been. */
  private wishFrom(action: Action): Wish | null {
    const { input, facing } = this;
    if (action === "super" || action === "throw") return action;
    if (action === "special") {
      if (input.held.down) return "special3";
      return input.direction === facing ? "special2" : "special1";
    }
    if (!isButton(action)) return null;
    const limb = action.endsWith("Punch") ? "punch" : "kick";
    if (limb === "punch" && this.power >= 100 && input.drew("super", facing)) return "super";
    const { specials } = this;
    const drawn = (special: Special) => special.with === limb && input.drew(special.motion, facing);
    // walking ahead before a quarter turn also looks like the other command
    const special =
      specials.find((one) => one.motion !== "623" && drawn(one)) ?? specials.find(drawn);
    if (special) {
      input.wipeTrail();
      return `special${specials.indexOf(special) + 1}` as Wish;
    }
    return input.bothLights(action) ? "throw" : action;
  }

  /* ---------------- gear ---------------- */

  /** There is something left to use. */
  private get loaded() {
    const gear = gearIn(this.hand);
    return !!gear && (!gear.ammo || this.ammo[this.hand as GearId]! > 0);
  }

  /** Their hand is empty just after a throw. */
  get holdsGear() {
    const gear = gearIn(this.hand);
    if (!gear) return false;
    if (!gear.thrown) return true;
    if (!(this.ammo[this.hand as GearId]! > 0)) return false;
    const move = this.state === "attack" ? this.move! : null;
    if (!move?.shot) return true;
    const thrown = move.releaseAt!;
    return !(this.frame >= thrown && this.frame < thrown + (move.air ? 99 : 9));
  }

  /** They put it away to cheer, to salute, and when they are on the floor. */
  get gearAway() {
    const { state, frame } = this;
    if (state === "win" || state === "sit" || state === "getup") return true;
    if (state === "knock") return frame > 12;
    // both hands are needed for a throw, and for a super move without gear
    if (state === "attack")
      return !this.move!.usesGear && (!!this.move!.grab || this.move!.rank === 4);
    return state === "bow" && frame < 52;
  }

  /** Asks for something from the bag, or for the next thing in it. */
  swapTo(hand?: Hand) {
    const { bag } = this;
    if (bag.length < 2 || (hand !== undefined && !bag.includes(hand))) return;
    hand ??= bag[(bag.indexOf(this.wanted ?? this.hand) + 1) % bag.length];
    this.wanted = hand === this.hand ? null : hand;
  }

  take(hand: Hand) {
    const { match } = this;
    this.hand = hand;
    this.wanted = null;
    this.lastMove = null;
    match.fx.sound("swap");
    if (match.practice && match.phase === "fight") {
      match.fx.say(gearIn(hand)?.name ?? "Bare hands", this.index);
    }
  }

  private refillAmmo() {
    for (const id of AMMO_IDS) {
      const gear = GEAR[id];
      if (this.ammo[id]! >= gear.ammo! || ++this.refill[id]! < gear.refillFrames!) continue;
      this.refill[id] = 0;
      this.ammo[id]!++;
      if (id === this.hand) this.match.fx.sound("fill");
    }
  }

  /** Nobody hits the boy with bare fists, nor he anybody: without bags to throw, it is back to the stick. */
  private keepPadded() {
    const { hand, match } = this;
    if (!match.padded) return;
    const gear = gearIn(hand);
    const spins = this.input.wish === "super" && !gear?.ammo;
    if (gear && this.input.wish === "super" ? spins : this.loaded || gear?.empty?.light) return;
    this.take("stick");
  }

  /* ---------------- picking a move ---------------- */

  private find(id: string): Move {
    return GEAR_MOVES[id] ?? this.fighter.skills.moves[id];
  }

  /** Whatever they hold has special moves of its own. */
  get specials(): Specials {
    const { hand } = this;
    const { skills } = this.fighter;
    if (hand === "bare" || (gearIn(hand)!.thrown && !this.loaded)) return skills.specials;
    return TRICKS[hand];
  }

  /** A dash goes towards the other one, or away from him. */
  get dashesAhead() {
    return this.dashing === this.facing;
  }

  private get airborne() {
    return this.state === "air";
  }

  /** The swing on a button. In a padded bout the kicks swing too: low, and hard. */
  private swingFor(button: Button) {
    const gear = gearIn(this.hand);
    const fist = button.endsWith("Punch");
    if (!gear || (!fist && !this.match.padded)) return null;
    const heavy = button.startsWith("heavy");
    const ducks = this.input.held.down || (!fist && !heavy);
    const swing = this.airborne ? "air" : ducks ? "low" : heavy ? "heavy" : "light";
    const id = (this.loaded ? gear.swings : gear.empty!)[swing];
    return id ? this.find(id) : null;
  }

  /** The move that a wish leads to from here, if there is one. */
  private moveFor(wish: Wish): Move | null {
    const { airborne, match, input } = this;
    const { skills } = this.fighter;
    switch (wish) {
      case "super":
        if (this.power < 100 || airborne) return null;
        return this.find(this.hand === "bare" ? skills.super : "whirl");
      case "throw":
        if (airborne) return null;
        return match.padded ? this.swingFor("heavyPunch") : this.find(skills.grab);
      case "special1":
      case "special2":
      case "special3": {
        const { move, air } = this.specials[Number(wish.at(-1)) - 1];
        if (!airborne) return this.find(move);
        if (air) return this.find(air);
        return this.find(move).usesGear && this.find(move).air ? this.find(move) : null;
      }
    }
    const { lastMove } = this;
    if (lastMove && this.chainFor > 0 && !airborne && input.held.down === !!lastMove.crouch) {
      const next = lastMove.next[wish];
      if (next) return this.find(next);
    }
    const posture = airborne ? "air" : input.held.down ? "duck" : "stand";
    return this.swingFor(wish) ?? this.find(skills[posture][wish]);
  }

  /**
   * Does what they wish for, if it can be done from here.
   *
   * @param above only something of a higher rank
   */
  private perform(above = 0) {
    const { input, match } = this;
    if (!input.wish) return false;
    this.keepPadded();
    let move = this.moveFor(input.wish);
    if (move && move.rank <= above) return false;
    input.takeWish();
    if (!move) return false;
    if (move.shot === "puff" && !move.air && match.opponentOf(this)?.buried) {
      // one heap at a time: they knock on the one they already made
      move = this.find(gearIn(this.hand)!.empty!.light!);
    }
    this.start(move);
    return true;
  }

  /* ---------------- attacking ---------------- */

  private start(move: Move) {
    const { match, facing } = this;
    const { fx } = match;
    const { loaded } = this;
    this.move = move;
    this.go("attack");
    this.attackCount++;
    this.hitsLanded = 0;
    this.returning = false;
    this.chainFor = 0;
    if (move.takeoff) {
      const [up, ahead] = move.takeoff;
      this.vy = up;
      this.vx = facing * ahead;
      fx.dust(this.x, 3, 0.4);
    }
    if (move.safe) this.safeFor = move.safe;
    if (match.phase !== "shop") match.habits.note(move);
    if (move.rank === 4) {
      this.beginSuper(move);
      return;
    }

    if (move.cord) fx.sound("zip");
    else if (move.shot === "puff") fx.sound("hose");
    else fx.sound(move.rank > 1 ? "big" : "whoosh");
    if (move.usesGear && gearIn(this.hand)?.ammo && !loaded && !move.air) fx.sound("empty");
    if (match.practice || move.rank === 3) fx.say(move.name, this.index);
  }

  private beginSuper(move: Move) {
    const { match } = this;
    const { fx } = match;
    this.power = 0;
    match.hitStop = SUPER_PAUSE;
    fx.sound("super");
    fx.spotlight(this.index, move.name);
  }

  /** They know the technique that is on no list, and haven't done it yet in this round. */
  get hasTrance() {
    const { match, index } = this;
    return match.knowsTrance(index) && (match.practice || !this.entranced);
  }

  /** Nothing keeps them from it. */
  get canEntrance() {
    const { state, move, y, holding, out } = this;
    if (out || y > 0 || holding || (state === "attack" && move === MOON)) return false;
    return FREE.includes(state) && this.hasTrance;
  }

  entrance(facing: Facing) {
    this.entranced = true;
    this.facing = facing;
    this.move = MOON;
    this.go("attack");
    this.vx = 0;
    this.attackCount++;
  }

  protected answer(caught: Move) {
    this.start(this.find(caught.answer!));
    this.safeFor = Math.max(this.safeFor, this.move!.active[1]);
  }

  /** Does what the keys ask for, now that they are free to move. Returns whether they did anything. */
  private act() {
    const { match, input, fighter } = this;
    if (this.perform()) return true;
    if (input.takeJump()) {
      [this.vy] = fighter.jump;
      this.vx = input.direction * fighter.jump[1];
      this.move = null;
      this.go("air");
      match.fx.sound("jump");
      match.fx.dust(this.x, 3, 0.4);
      return true;
    }
    const way = input.takeDash();
    if (!way) return false;
    this.dashing = way as Facing;
    this.go("dash");
    match.fx.sound("whoosh");
    match.fx.dust(this.x, 4, 0.6);
    return true;
  }

  private strike() {
    const { match, facing } = this;
    let move = this.move;
    if (!move) return;
    if (move.shot) {
      if (this.frame === move.releaseAt) match.shots.launch(move, this);
      return;
    }
    if (move.grab) {
      this.grab(move);
      return;
    }
    if (move.returnHit && this.frame >= move.returnHit.active[0]) {
      move = move.returnHit;
      if (!this.returning) {
        this.returning = true;
        this.hitsLanded = 0;
      }
    }
    const { frame } = this;
    const [from, to] = move.active;
    if (frame < from || frame > to) return;
    const { beats } = move;
    if (beats ? !beats.includes(frame) : this.hitsLanded) return;

    const target = match.opponentOf(this);
    if (!target) return;
    const gear = gearIn(this.hand);
    const higher = move.usesGear ? this.fighter.swings.height : 1;
    const [low, high] = move.height.map((height) => height * higher);
    const ahead = move.cord
      ? 0.27 + move.cordLength! * cordOut(move, frame * move.rate)
      : this.reachOf(move);
    const lands = boxHits(
      this.x,
      facing,
      move.around
        ? [-ahead, ahead, this.y + low, this.y + high]
        : [0.02, ahead, this.y + low, this.y + high],
      target.x,
      target.girth,
      target.y,
      target.y + target.height,
    );
    if (!lands) return;
    this.hitsLanded++;
    if (beats && move.last && frame === beats[beats.length - 1]) move = { ...move, ...move.last };
    // the whirl hits with whatever they hold
    if (move.around && gear && !gear.thrown) {
      move = { ...move, effect: gear.effect, sound: gear.sound! };
    }
    target.takeHit(move, this);
  }

  /** How far a move reaches. Longer arms carry gear further. */
  reachOf(move: Move) {
    if (!move.usesGear) return move.reach;
    const reach = move.around ? (gearIn(this.hand)?.whirlReach ?? move.reach) : move.reach;
    return reach + this.fighter.swings.reach;
  }

  /** Takes hold of whoever is close enough, and throws him. */
  private grab(move: Move) {
    const { match, frame, facing } = this;
    const { active, grab } = move;
    const target = match.opponentOf(this);
    if (!target || !grab) return;
    if (!this.holding) {
      if (frame < active[0] || frame > active[1] || !target.graspable) return;
      const ahead = (target.x - this.x) * facing;
      if (ahead < 0 || ahead > grab.range) return;
      this.holding = true;
      this.hitsLanded++;
      this.frame = active[1];
      match.fx.sound("block");
      target.seize(this);
      return;
    }
    const held = placeAt(grab.path, frame, (target.x - this.x) * facing);
    target.carry(clamp(this.x + facing * held[0], -match.edge, match.edge), held[1], held[2]);
    if (frame < grab.release) return;
    this.holding = false;
    target.letFly(move, this);
  }

  /** Their attack may still hit somebody who stands there. */
  menaces(x: number) {
    const { state, move, frame, facing } = this;
    if (state !== "attack" || !move || move.grab || frame > move.active[1] + 1) return false;
    const ahead = (x - this.x) * facing;
    const run = (move.lunge?.[2] ?? 0) + (move.takeoff ? 0.7 : 0) + (move.cord ? 0.6 : 0);
    return ahead > -0.2 && ahead < this.reachOf(move) + run + 0.32;
  }

  /* ---------------- one step ---------------- */

  coolDown() {
    this.input.step();
    if (this.comboTimer > 0 && --this.comboTimer === 0) this.combo = 0;
  }

  update() {
    const { match } = this;
    this.previousX = this.x;
    this.previousY = this.y;
    this.frame++;
    if (this.safeFor > 0) this.safeFor--;
    if (this.chainFor > 0) this.chainFor--;
    this.refillAmmo();
    if (this.wanted !== null && this.canSwap) this.take(this.wanted);
    if (match.phase === "intro" || match.phase === "title") this.vx *= 0.7;
    else if (this.runState()) return;
    this.x += this.vx * FRAME;
  }

  /** Returns true when the next move of a chain has just begun. */
  private runState() {
    const { input } = this;
    switch (this.state) {
      case "stance":
      case "walk":
      case "duck":
        this.standReady();
        break;
      case "dash":
        this.dash();
        break;
      case "guard":
        this.keepGuard();
        break;
      case "attack":
        if (this.attack()) return true;
        this.strike();
        break;
      case "air":
        this.vx = lerp(this.vx, input.direction * this.fighter.jump[1], 0.05);
        this.fall();
        // one attack for each jump
        if (this.state === "air" && !this.move) this.perform();
        break;
      case "land":
        this.vx *= 0.6;
        if (this.frame >= 4 && (this.act() || this.frame >= 9) && this.state === "land") {
          this.go("stance");
        }
        break;
      case "guardhit":
        this.vx *= 0.86;
        if (this.frame < this.stun) break;
        this.wary = 6;
        this.go("guard");
        break;
      case "hit":
        this.vx *= 0.88;
        if (this.y > 0) this.fall(true);
        if (this.frame >= this.stun) this.go(input.held.down ? "duck" : "stance");
        break;
      case "held":
        this.struggle();
        break;
      case "knock":
        this.tumble();
        break;
      case "getup":
        this.vx = 0;
        if (this.frame < 34) break;
        this.go("stance");
        this.safeFor = this.match.mode === "versus" ? 6 : 34;
        break;
      default:
        this.vx *= 0.8;
        if (this.backIn > 0 && --this.backIn === 0) this.comeBack();
    }
    return false;
  }

  private get canSwap() {
    if (this.state === "air") return !this.move;
    return ["stance", "walk", "duck", "guard", "land", "bow"].includes(this.state);
  }

  private faceOpponent() {
    const target = this.match.opponentOf(this);
    if (target) this.facing = target.x >= this.x ? 1 : -1;
  }

  private standReady() {
    const { input, match } = this;
    this.faceOpponent();
    const { facing } = this;
    if (this.act()) return;
    if (this.holdsAway(-facing) && match.threatens(this)) {
      this.wary = 6;
      this.go("guard");
      this.keepGuard();
      return;
    }
    if (input.held.down) {
      if (this.state !== "duck") this.go("duck");
      this.vx *= 0.6;
      return;
    }
    const [ahead, back] = this.fighter.walk;
    const speed = input.direction * (input.direction === facing ? ahead : back);
    this.vx = lerp(this.vx, speed, 0.4);
    const state = Math.abs(this.vx) > 0.05 ? "walk" : "stance";
    if (state !== this.state) this.go(state);
  }

  /** While something is coming, they stand still with their guard up. */
  private keepGuard() {
    const { input, match } = this;
    this.vx *= 0.7;
    this.faceOpponent();
    this.low = input.held.down;
    if (this.frame > 1 && this.act()) return;
    const away = this.holdsAway(-this.facing);
    if (away && match.threatens(this)) this.wary = 6;
    else if (!away || --this.wary <= 0) this.go(this.low ? "duck" : "stance");
  }

  private dash() {
    const { frame, dashing, facing } = this;
    const i = dashing === facing ? 0 : 1;
    // fast at first
    const speed = (2 * this.fighter.dash[i]) / (DASH[i] * FRAME);
    this.vx = dashing * speed * (1 - frame / DASH[i]);
    if (i === 0 && frame >= DASH_OPEN && this.act()) return;
    if (frame >= DASH[i]) this.go("stance");
  }

  /** Returns true when the next move of a chain has just begun. */
  private attack() {
    const { input, frame, facing } = this;
    const move = this.move!;
    if (move.air) {
      this.fall();
      return false;
    }
    if (move.lunge && frame >= move.lunge[0] && frame <= move.lunge[1]) {
      const [from, to, metres] = move.lunge;
      this.vx = (facing * metres) / ((to - from + 1) * FRAME);
    } else this.vx *= 0.7;

    const { wish } = input;
    const ducks = !!move.crouch;
    if (wish === "throw" && move.rank === 1 && !move.usesGear && frame <= SECOND_THOUGHTS) {
      return this.perform();
    }
    const [from, to] = move.cancel;
    if (this.hitsLanded && !this.holding && frame >= from && frame <= to) {
      if (this.perform(move.rank)) return true;
    }
    const next = wish && input.held.down === ducks && move.next[wish as Button];
    if (next && move.chain) {
      if (frame >= move.chain[0]) {
        input.takeWish();
        this.start(this.find(next));
        return true;
      }
      input.waitABit();
    }
    const missed = !!move.grab && !this.hitsLanded && frame >= move.active[1] + MISSED_GRAB;
    if (frame >= move.length || missed) {
      this.lastMove = move;
      this.chainFor = CHAIN_WAITS;
      this.go(input.held.down && ducks ? "duck" : "stance");
    }
    return false;
  }

  /** Back on their feet, with some of their wind. */
  private comeBack() {
    this.hp = 40;
    this.go("getup");
    this.match.fx.sound("fill");
    this.match.fx.say("Back in the fight", this.index, 80);
  }
}

/** Where somebody is held in a frame of a throw. Before the first frame of the path he is pulled there. */
function placeAt(
  path: readonly (readonly [number, number, number, number])[],
  frame: number,
  now: number,
): readonly [ahead: number, up: number, tilt: number] {
  const i = path.findIndex(([at]) => at >= frame);
  if (i < 0) {
    const [, ahead, up, tilt] = path[path.length - 1];
    return [ahead, up, tilt];
  }
  const [to, ahead, up, tilt] = path[i];
  if (i === 0) return [lerp(now, ahead, 1 / (to - frame + 1)), 0, 0];
  const [from, wasAhead, wasUp, wasTilt] = path[i - 1];
  const share = (frame - from) / (to - from);
  return [lerp(wasAhead, ahead, share), lerp(wasUp, up, share), lerp(wasTilt, tilt, share)];
}
