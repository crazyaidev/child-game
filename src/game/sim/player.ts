import { FIGHTERS } from "../data/fighters";
import { AMMO_IDS, fullAmmo, GEAR, isSoftToy, noRefill, type SoftToy } from "../data/gear";
import { MOVES, type AttackKey, type Move, type MoveId } from "../data/moves";
import { boxHits, FRAME, lerp } from "../math";
import type { Facing, FighterId, GearId } from "../types";
import { cordOut } from "./cord";
import { Input, type InputBits } from "./input";
import type { Match } from "./match";
import type { Shot } from "./shots";
import { loadState, saveState, type State } from "./state";
import type { Target } from "./target";

export type PlayerState =
  | "stance"
  | "walk"
  | "duck"
  | "guard"
  | "guardhit"
  | "attack"
  | "air"
  | "land"
  | "hit"
  | "knock"
  | "getup"
  | "bubble"
  | "sit"
  | "bow"
  | "win";

/** What is in his hand. */
export type Hand = GearId | "bare";
export const gearIn = (hand: Hand) => (hand === "bare" ? undefined : GEAR[hand]);

/** A hit on its way to him. */
export interface Blow {
  damage: number;
  stun: number;
  push: number;
  height: "high" | "mid" | "low";
  heavy?: boolean;
  knocksDown?: boolean;
}

const GRAVITY = 8.6;
const JUMP_SPEED = 3.05;
/** Nothing can be done to him in these. */
const OUT_OF_REACH: readonly PlayerState[] = ["knock", "getup", "sit", "win"];

const ATTACK_KEYS = ["punch", "kick"] as const;

/** In a toy fight between two players. */
const TOY_FIGHT = {
  /** Hits in a row until he falls over, so nobody gets stuck in a combo. */
  comboLimit: 4,
  /** Share of a toy's usual damage, so that nobody has to pick the same one. */
  damage: { pillow: 0.84, noodle: 0.88, hammer: 0.7, balloon: 1.1, bubble: 1.06 },
  /** Steps in a bubble. Every press takes some off. */
  bubble: 100,
  struggle: 7,
};

/** A fighter with somebody at the controls. */
export class Player implements Target {
  x = -0.55;
  y = 0;
  vx = 0;
  vy = 0;
  /** Where he was one step ago, so drawing can glide between steps. */
  previousX = -0.55;
  previousY = 0;
  facing: Facing = 1;
  hp = 100;
  honey = 0;

  state: PlayerState = "stance";
  /** Steps since he entered this state. */
  frame = 0;
  move: Move | null = null;
  /** Goes up with every attack, so robots react to each one only once. */
  attackCount = 0;
  hitsLanded = 0;
  /** Nothing hurts him for this many steps. */
  safeFor = 0;
  /** Turns of the walking animation. */
  strides = 0;
  stun = 0;
  hitHigh = false;

  /** Hits in a row, and how many steps he has left for the next one. */
  combo = 0;
  comboTimer = 0;
  bestCombo = 0;
  roundCombo = 0;
  /** Hits that landed on a guard this round. */
  guarded = 0;
  /** Points of damage he has dealt this match. */
  dealt = 0;

  hand: Hand = "bare";
  bag: Hand[] = ["bare"];
  /** What he will take out as soon as he can. */
  wanted: Hand | null = null;
  ammo = fullAmmo();
  refill = noRefill();

  /** Presses made during a swing wait here for it to finish. */
  queue: AttackKey[] = [];
  private lastMove: Move | null = null;
  /** Steps left in which the next press still chains on. */
  private chainFor = 0;
  /** The gear on its cord is on its way back. */
  private returning = false;

  /* only in a toy fight */
  /** Steps he stays soaked, and slower. */
  wet = 0;
  private lag = 0;
  /** Steps he stays in a bubble. */
  trapFor = 0;
  wobble = 0;
  /** Too soapy to be trapped again. */
  private soapy = 0;

  /** Steps until he is back on his feet, when his partner fights on without him. */
  backIn = 0;

  input = new Input();

  constructor(
    private readonly match: Match,
    /** His place in the match: 0 or 1. */
    readonly index: number,
    public fighterId: FighterId,
  ) {}

  save() {
    return { ...saveState(this, ["match", "index", "input"]), input: saveState(this.input, []) };
  }

  load({ input, ...state }: ReturnType<Player["save"]>) {
    loadState(this, state as State);
    loadState(this.input, input);
  }

  /* ---------------- what he is doing ---------------- */

  get fighter() {
    return FIGHTERS[this.fighterId];
  }

  /** He has no wind left. */
  get out() {
    return this.hp <= 0;
  }

  go(state: PlayerState) {
    this.state = state;
    this.frame = 0;
    if (state !== "attack") this.queue.length = 0;
  }

  /** Back on his mark, unhurt and standing. */
  reset(x: number, facing: Facing = 1) {
    Object.assign(this, { x, previousX: x, y: 0, previousY: 0, vx: 0, vy: 0, facing });
    this.hp = 100;
    this.safeFor = 0;
    this.move = null;
    this.lastMove = null;
    this.chainFor = 0;
    this.combo = this.comboTimer = this.roundCombo = this.guarded = 0;
    this.wet = this.lag = this.trapFor = this.wobble = this.soapy = this.backIn = 0;
    this.go("stance");
  }

  /** Everything loaded, and the first thing from his bag in his hand. */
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

  get height() {
    const [standing, ducking] = this.fighter.tall;
    const low = this.state === "duck" || (this.state === "attack" && this.move!.crouch);
    return low ? ducking : standing;
  }

  get halfWidth() {
    return this.fighter.halfWidth;
  }

  get girth() {
    return this.trapped ? 0.24 : this.halfWidth;
  }

  get middle() {
    return this.y + 0.36;
  }

  get trapped() {
    return this.state === "bubble";
  }

  get inTheWay() {
    return !this.trapped && !OUT_OF_REACH.includes(this.state);
  }

  get burstsBubbles() {
    return this.soapy > 0 || this.safeFor > 0;
  }

  /* ---------------- input ---------------- */

  /** What his player asked for since the last step. */
  listen(bits: InputBits) {
    const { input } = this;
    input.hold(bits);
    for (const action of Input.pressed(bits)) {
      input.ask(action);
      const attack = action === "punch" || action === "kick";
      if (attack && this.state === "attack" && this.queue.length < 2) this.queue.push(action);
      if (this.trapped) this.trapFor -= TOY_FIGHT.struggle;
    }
    const swap = Input.swap(bits);
    if (swap === "next") this.swapTo();
    else if (swap !== null && this.bag[swap]) this.swapTo(this.bag[swap]);
  }

  /* ---------------- gear ---------------- */

  /** There is something left to use. */
  private get loaded() {
    const gear = gearIn(this.hand);
    return !!gear && (!gear.ammo || this.ammo[this.hand as GearId]! > 0);
  }

  /** His hand is empty just after a throw. */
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

  /** He puts it away to cheer, and when he is on the floor. The grown-up bows first and takes his tool out after. */
  get gearAway() {
    const { state, frame } = this;
    if (state === "win" || state === "sit" || state === "getup") return true;
    if (state === "knock") return frame > 12;
    return state === "bow" && this.fighterId === "grownup" && frame < 52;
  }

  /** Asks for something from his bag, or for the next thing in it. */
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

  /* ---------------- attacking ---------------- */

  private start(id: MoveId) {
    const { match } = this;
    const { fx } = match;
    // nobody hits a friend with his fists: without balloons he goes back to his pillow
    if (match.toysOnly && !this.loaded && !gearIn(this.hand)?.empty?.jab) this.take("pillow");
    const gear = gearIn(this.hand);
    if (gear) {
      const swaps = this.loaded ? gear.replaces : gear.empty!;
      id = (match.toysOnly && isSoftToy(this.hand) && gear.heavy?.[id]) || (swaps[id] ?? id);
    }
    if (MOVES[id].shot === "bubble" && !MOVES[id].air && match.opponentOf(this)?.trapped) {
      id = gear!.empty!.jab!; // one at a time: he taps the bubble he already made
    }
    const move = (this.move = this.fighter.moves[id] ?? MOVES[id]);
    this.go("attack");
    this.attackCount++;
    this.hitsLanded = 0;
    this.returning = false;
    this.chainFor = 0;
    if (match.phase !== "shop") match.habits.note(id);

    if (move.cord) fx.sound("zip");
    else if (move.shot === "bubble") fx.sound(this.hand === "foam" ? "hose" : "blow");
    else fx.sound(move.heavy || move.super ? "big" : "whoosh");
    if (gear?.ammo && !this.loaded && !move.air && id !== "kick" && !move.super) {
      fx.sound("empty");
    }
    if (match.practice) fx.say(move.name, this.index);
  }

  /** Does what the keys ask for, now that he is free to move. Returns whether he did anything. */
  private act() {
    const { match, input } = this;
    const { held, asked } = input;
    const { fx } = match;
    if (asked.super > 0 && this.honey >= 100) {
      asked.super = 0;
      this.honey = 0;
      if (match.toysOnly && (!gearIn(this.hand) || gearIn(this.hand)!.ammo)) this.take("pillow");
      this.start("whirl");
      this.safeFor = 66;
      fx.sound("super");
      fx.announce(`${this.fighter.superName}!`, "go", 60);
      return true;
    }
    for (const key of ATTACK_KEYS) {
      if (asked[key] <= 0) continue;
      asked[key] = 0;
      const chained = this.chainFor > 0 && !held.down && this.lastMove?.next[key];
      const plain = held.down
        ? key === "punch"
          ? "low"
          : "sweep"
        : key === "punch"
          ? "jab"
          : "kick";
      this.start(chained || plain);
      return true;
    }
    if (held.block) {
      this.go("guard");
      return true;
    }
    if (asked.up > 0) {
      asked.up = 0;
      this.vy = JUMP_SPEED;
      this.vx = input.direction * 0.95;
      this.move = null;
      this.go("air");
      fx.sound("jump");
      fx.dust(this.x, 3, 0.4);
      return true;
    }
    return false;
  }

  private strike() {
    const { match } = this;
    let move = this.move;
    if (!move) return;
    if (move.shot) {
      if (this.frame === move.releaseAt) match.shots.launch(move, this);
      return;
    }
    if (move.returnHit && this.frame >= move.returnHit.active[0]) {
      move = move.returnHit;
      if (!this.returning) {
        this.returning = true;
        this.hitsLanded = 0;
      }
    }
    const [from, to] = move.active;
    if (this.frame < from || this.frame > to) return;
    if (move.repeatsEvery ? (this.frame - from) % move.repeatsEvery : this.hitsLanded) return;

    const target = match.opponentOf(this);
    if (!target) return;
    const gear = gearIn(this.hand);
    const [low, high] = move.height;
    const around = gear?.whirlReach ?? move.reach;
    const ahead = move.cord
      ? 0.27 + move.cordLength! * cordOut(move, this.frame * move.rate)
      : move.reach;
    const lands = boxHits(
      this.x,
      this.facing,
      move.super ? [-around, around, low, high] : [0.02, ahead, this.y + low, this.y + high],
      target.x,
      target.girth,
      target.y,
      target.y + target.height,
    );
    if (!lands) return;
    this.hitsLanded++;
    // the super move hits with whatever he holds
    target.takeHit(
      move.super && gear && !gear.thrown
        ? { ...move, effect: gear.effect, sound: gear.sound! }
        : move,
      this,
    );
  }

  /** @param steps how long he has to land the next hit */
  addToCombo(steps: number) {
    this.combo++;
    this.comboTimer = steps;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.roundCombo = Math.max(this.roundCombo, this.combo);
  }

  /* ---------------- one step ---------------- */

  coolDown() {
    this.input.step();
    if (this.comboTimer > 0 && --this.comboTimer === 0) this.combo = 0;
  }

  update() {
    const { match, input } = this;
    const { held, asked } = input;
    this.previousX = this.x;
    this.previousY = this.y;
    if (this.soapy > 0) this.soapy--;
    if (this.wet > 0 && this.drip()) return;
    this.frame++;
    if (this.safeFor > 0) this.safeFor--;
    if (this.chainFor > 0) this.chainFor--;
    this.refillAmmo();
    if (this.wanted !== null && this.canSwap) this.take(this.wanted);

    if (match.phase === "intro" || match.phase === "title") this.vx *= 0.7;
    else {
      switch (this.state) {
        case "stance":
        case "walk":
        case "duck":
          this.stand();
          break;
        case "guard":
          this.vx *= 0.7;
          this.faceOpponent();
          if (!held.block) this.go("stance");
          else if (asked.punch > 0 || asked.kick > 0 || asked.super > 0) this.act();
          break;
        case "attack":
          if (this.attack()) return;
          this.strike();
          break;
        case "air":
          this.vx = lerp(this.vx, input.direction * 0.95, 0.05);
          this.fall();
          if (this.state === "air") this.attackFromAir();
          break;
        case "land":
          this.vx *= 0.6;
          if (this.frame >= 4 && (this.act() || this.frame >= 9) && this.state === "land") {
            this.go("stance");
          }
          break;
        case "guardhit":
          this.vx *= 0.86;
          if (this.frame >= 14) this.go(held.block ? "guard" : "stance");
          break;
        case "hit":
          this.vx *= 0.88;
          if (this.y > 0) this.fall(true);
          if (this.frame >= this.stun) this.go("stance");
          break;
        case "knock":
          this.tumble();
          break;
        case "getup":
          this.vx = 0;
          if (this.frame >= 34) {
            this.go("stance");
            this.safeFor = 34;
          }
          break;
        case "bubble":
          this.float();
          break;
        default:
          this.vx *= 0.8;
          if (this.backIn > 0 && --this.backIn === 0) this.comeBack();
      }
    }
    this.x += this.vx * FRAME;
  }

  private get canSwap() {
    if (this.state === "air") return !this.move;
    return ["stance", "walk", "duck", "guard", "land", "bow"].includes(this.state);
  }

  private faceOpponent() {
    const target = this.match.opponentOf(this);
    if (target) this.facing = target.x >= this.x ? 1 : -1;
  }

  private stand() {
    const { input } = this;
    this.faceOpponent();
    if (this.act()) return;
    if (input.held.down) {
      if (this.state !== "duck") this.go("duck");
      this.vx *= 0.6;
      return;
    }
    const speed = input.direction * (input.direction === this.facing ? 0.64 : 0.5);
    this.vx = lerp(this.vx, speed, 0.4);
    const state = Math.abs(this.vx) > 0.05 ? "walk" : "stance";
    if (state !== this.state) this.go(state);
  }

  /** Returns true when the next move of a chain has just begun. */
  private attack() {
    const { held, asked } = this.input;
    const move = this.move!;
    if (move.air) {
      this.fall();
      return false;
    }
    if (move.lunge && this.frame >= move.lunge[0] && this.frame <= move.lunge[1]) {
      const [from, to, metres] = move.lunge;
      this.vx = (this.facing * metres) / ((to - from + 1) * FRAME);
    } else this.vx *= 0.7;

    if (move.chain && this.frame >= move.chain[0]) {
      const i = this.queue.findIndex((key) => move.next[key]);
      if (i >= 0) {
        const key = this.queue[i];
        this.queue.splice(0, i + 1);
        asked[key] = 0;
        this.start(held.down ? (key === "kick" ? "sweep" : "low") : move.next[key]!);
        return true;
      }
    }
    if (this.frame >= move.length) {
      this.lastMove = move;
      this.chainFor = 12;
      this.go(held.down && move.crouch ? "duck" : "stance");
    }
    return false;
  }

  private attackFromAir() {
    const { asked } = this.input;
    if (this.move) return;
    for (const key of ATTACK_KEYS) {
      if (asked[key] <= 0) continue;
      asked[key] = 0;
      this.start(key === "kick" ? "fly" : "hammer");
      return;
    }
  }

  private fall(softly = false) {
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

  private tumble() {
    const { fx } = this.match;
    this.vx *= this.frame < 14 ? 0.97 : 0.8;
    if (this.y > 0) {
      this.vy -= GRAVITY * FRAME;
      this.y = Math.max(0, this.y + this.vy * FRAME);
    }
    if (this.frame === 16) {
      fx.sound("land");
      fx.dust(this.x - this.facing * 0.06, 7, 0.8);
      fx.shake(5);
    }
    if (this.frame >= 48) this.go(this.out ? "sit" : "getup");
  }

  /* ---------------- being hit by a robot ---------------- */

  /**
   * @param from who or what hits him; it learns whether it landed
   * @param low where the stars fly: at his feet, or at his chest
   */
  hurt(blow: Blow, from: { x: number; vx: number; landed?: boolean }, low = false) {
    const { match } = this;
    const { fx } = match;
    if (this.safeFor > 0 || OUT_OF_REACH.includes(this.state)) return;
    const away = Math.sign(this.x - from.x) || -this.facing;
    if (this.state === "guard" || this.state === "guardhit") {
      this.block(blow, from, away);
      return;
    }

    const damage = Math.round(blow.damage * match.robotLevel.damage);
    this.hp = Math.max(0, this.hp - damage);
    from.landed = true;
    this.gainHoney(6);
    this.combo = 0;
    match.hitStop = blow.heavy ? 9 : 6;
    fx.shake(blow.heavy ? 9 : 4);
    fx.sound("ouch");
    fx.sound(blow.heavy ? "heavy" : "hit");
    const y = this.y + (low ? 0.12 : 0.46);
    fx.burst(this.x - away * 0.08, y, blow.heavy ? 8 : 5, blow.heavy);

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

    this.move = null;
    if (blow.knocksDown || this.hp <= 0 || this.y > 0.02) {
      this.fallOver(away, blow.push);
      if (blow.heavy) fx.say(match.random.pick(["Bonk!", "Whoops!", "Oof!"]), this.index, 60);
    } else {
      this.go("hit");
      this.stun = blow.stun;
      this.vx = away * blow.push;
      this.hitHigh =
        blow.height !== "low" && (blow.height === "high" || this.attackCount % 2 === 1);
      this.attackCount++;
    }
    if (this.hp <= 0) match.playerOut(this);
  }

  private fallOver(away: number, push: number) {
    this.go("knock");
    this.vx = away * Math.max(1.2, push);
    this.vy = 1.5;
    if (this.y <= 0) this.y = 0.001;
  }

  private block(blow: Blow, from: { vx: number; landed?: boolean }, away: number) {
    const { match } = this;
    const damage = Math.ceil(blow.damage * match.robotLevel.damage * 0.15);
    this.hp = Math.max(1, this.hp - damage);
    from.landed = true;
    from.vx = -away * 0.5;
    this.brace(away * (blow.push * 0.55 + 0.35));
    match.hitStop = 5;
    this.gainHoney(3);
  }

  private brace(pushed: number) {
    const { fx } = this.match;
    this.go("guardhit");
    this.vx = pushed;
    fx.sound("block");
    fx.emit("ring", {
      x: this.x + this.facing * 0.17,
      y: 0.5,
      from: 0.1,
      to: 0.32,
      life: 11,
      tint: "#bfe6ff",
    });
  }

  /** Fills the honey bar: a little for every hit, and more for hard ones. */
  gainHoney(amount: number, extra = 0) {
    this.honey = Math.min(100, this.honey + amount + extra);
  }

  /** Back on his feet, with some of his wind. */
  private comeBack() {
    this.hp = 40;
    this.go("getup");
    this.match.fx.sound("fill");
    this.match.fx.say("Back in!", this.index, 80);
  }

  /* ---------------- a toy fight: being hit by the other player ---------------- */

  takeHit(move: Move, by: Player, shot?: Shot) {
    const { match } = this;
    const { fx } = match;
    if (match.phase !== "fight" || this.safeFor > 0 || OUT_OF_REACH.includes(this.state)) return;
    const away = shot ? shot.direction : Math.sign(this.x - by.x) || by.facing;
    const y = shot ? shot.y : by.y + (move.height[0] + move.height[1]) / 2;
    const x = this.x - away * this.halfWidth * 0.7;
    const guarding = this.state === "guard" || this.state === "guardhit";

    if (guarding && !move.low && !move.super && !move.breaksGuard) {
      this.brace(away * Math.abs(move.push) * 0.7);
      if (!shot) by.vx = -away * 0.7;
      match.hitStop = 4;
      this.hp = Math.max(1, this.hp - 1);
      this.gainHoney(4);
      by.gainHoney(2);
      by.guarded++;
      return;
    }

    const wasTrapped = this.trapped;
    if (wasTrapped) this.burst();
    if (move.soak) this.wet = Math.max(this.wet, 130);
    by.addToCombo(70);
    const share = TOY_FIGHT.damage[(shot?.gear ?? by.hand) as SoftToy];
    const scaled = move.damage * share * Math.max(0.5, 1 - 0.1 * (by.combo - 1));
    const damage = Math.max(1, Math.round(scaled)) + (wasTrapped ? 6 : 0);
    this.hp = Math.max(0, this.hp - damage);
    by.dealt += damage;
    by.gainHoney(4, damage * 0.7);
    this.gainHoney(3, damage * 0.4);
    this.combo = 0;

    const big = !!move.heavy || !!move.air;
    match.hitStop = move.hitStop;
    fx.sound(move.sound);
    fx.sound("giggle");
    fx.burst(x, y, big ? 8 : 4, big);
    if (move.effect) fx.impact(move.effect, x, y, big ? 9 : 4, shot?.tint);
    fx.shake(big ? 6 : 2);
    fx.cheer(big ? 1 : 0.4);
    if (move.word) {
      fx.word(typeof move.word === "string" ? move.word : "BOP!", {
        x: x + away * 0.16,
        y: Math.min(y + 0.3, 0.98),
        z: 0.34,
        vy: 0.22,
        from: 0.3,
        to: 0.3,
        pops: true,
        angle: (match.random.next() - 0.5) * 0.3,
        life: 34,
      });
    }

    this.move = null;
    const broken = guarding && move.breaksGuard;
    if (broken) {
      fx.say("Guard popped open!", by.index, 110);
      this.go("hit");
      this.stun = 44;
      this.hitHigh = true;
      this.vx = away * 0.4;
    } else if (
      this.out ||
      move.lift ||
      this.y > 0.02 ||
      wasTrapped ||
      by.combo >= TOY_FIGHT.comboLimit
    ) {
      this.fallOver(away, Math.min(2, Math.abs(move.push)));
    } else {
      this.go("hit");
      this.stun = Math.max(12, move.stun - 2 * by.combo);
      this.hitHigh = move.height[0] > 0.3;
      this.vx = away * Math.abs(move.push);
    }
    if (this.out) match.playerOut(this);
  }

  /** A big bubble got him. He floats in it until it bursts, sooner if he struggles. */
  trap(shot: Shot) {
    const { match } = this;
    if (this.state === "guard" || this.state === "guardhit") {
      match.shots.pop(shot);
      this.brace(shot.direction * 0.3);
      return;
    }
    this.go("bubble");
    this.move = null;
    this.trapFor = TOY_FIGHT.bubble;
    this.vx = shot.direction * 0.12;
    match.fx.sound("trap");
    match.fx.sound("giggle");
    match.fx.say("Press anything to get out!", this.index, 90);
  }

  private float() {
    this.vx *= 0.96;
    if (this.wobble > 0) this.wobble--;
    this.y = lerp(this.y, 0.14, 0.07);
    if (--this.trapFor > 0) return;
    this.burst();
    this.vy = 0;
    this.go("air");
  }

  private burst() {
    this.match.shots.pop({ x: this.x, y: this.y + 0.36, gear: "bubble" });
    this.trapFor = 0;
    this.soapy = 200;
  }

  /** Soaked, he misses about one step in five. Returns true when this is one of them. */
  private drip() {
    const { fx, random } = this.match;
    this.wet--;
    if (this.wet % 9 === 0) {
      fx.emit("drop", {
        x: this.x + (random.next() - 0.5) * this.halfWidth * 2,
        y: this.y + 0.2 + random.next() * 0.4,
        vy: -0.2,
        gravity: 3,
        from: 0.035,
        to: 0.03,
        life: 16,
      });
    }
    if (this.state !== "walk" && this.state !== "stance" && this.state !== "attack") return false;
    this.lag += 0.2;
    if (this.lag < 1) return false;
    this.lag -= 1;
    return true;
  }
}
