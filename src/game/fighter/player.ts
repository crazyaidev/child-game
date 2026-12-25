import { AMMO_IDS, fullAmmo, GEAR, noRefill } from "../data/gear";
import { MOVES, type AttackKey, type Move, type MoveId } from "../data/moves";
import type { Game } from "../game";
import { cordOut } from "../gear/cord";
import { boxHits, FRAME, lerp, PI } from "../math";
import type { Facing, GearId } from "../types";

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
/** He faces the robot, turned a little towards the camera. */
export const FIGHTING_YAW = PI / 2 - 0.26;

const ATTACK_KEYS = ["punch", "kick"] as const;

/** The fighter you control. */
export class Player {
  x = -0.55;
  y = 0;
  vx = 0;
  vy = 0;
  /** Where he was one step ago, so drawing can glide between steps. */
  previousX = -0.55;
  previousY = 0;
  facing: Facing = 1;
  yaw = FIGHTING_YAW;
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

  hand: Hand = "bare";
  bag: Hand[] = ["bare"];
  /** What he will take out as soon as he can. */
  wanted: Hand | null = null;
  ammo = fullAmmo();
  refill = noRefill();
  /** 0 is put away, 1 is out. */
  gearOut = 1;

  /** Presses made during a swing wait here for it to finish. */
  readonly queue: AttackKey[] = [];
  private lastMove: Move | null = null;
  /** Steps left in which the next press still chains on. */
  private chainFor = 0;
  /** The gear on its cord is on its way back. */
  private returning = false;

  constructor(private readonly game: Game) {}

  /* ---------------- what he is doing ---------------- */

  go(state: PlayerState) {
    this.state = state;
    this.frame = 0;
    if (state !== "attack") this.queue.length = 0;
  }

  /** Back to the middle, unhurt and standing. */
  reset(x: number) {
    Object.assign(this, { x, previousX: x, y: 0, previousY: 0, vx: 0, vy: 0, facing: 1 });
    this.hp = 100;
    this.safeFor = 0;
    this.move = null;
    this.lastMove = null;
    this.chainFor = 0;
    this.go("stance");
  }

  get height() {
    const [standing, ducking] = this.game.fighter.tall;
    const low = this.state === "duck" || (this.state === "attack" && this.move!.crouch);
    return low ? ducking : standing;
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
    return state === "bow" && this.game.fighterId === "grownup" && frame < 52;
  }

  /** Asks for something from his bag, or for the next thing in it. */
  swapTo(hand?: Hand) {
    const { bag } = this;
    if (bag.length < 2 || (hand !== undefined && !bag.includes(hand))) return;
    hand ??= bag[(bag.indexOf(this.wanted ?? this.hand) + 1) % bag.length];
    this.wanted = hand === this.hand ? null : hand;
  }

  take(hand: Hand) {
    const { game } = this;
    this.hand = hand;
    this.wanted = null;
    this.gearOut = 0;
    this.lastMove = null;
    game.sound.play("swap");
    if (game.practice && game.phase === "fight") game.say(gearIn(hand)?.name ?? "Bare hands");
  }

  private refillAmmo() {
    for (const id of AMMO_IDS) {
      const gear = GEAR[id];
      if (this.ammo[id]! >= gear.ammo! || ++this.refill[id]! < gear.refillFrames!) continue;
      this.refill[id] = 0;
      this.ammo[id]!++;
      if (id !== this.hand) continue;
      this.game.sound.play("fill");
      if (this.ammo[id] === 1) this.gearOut = 0;
    }
  }

  /* ---------------- attacking ---------------- */

  private start(id: MoveId) {
    const { game } = this;
    const gear = gearIn(this.hand);
    if (gear) id = (this.loaded ? gear.replaces : gear.empty!)[id] ?? id;
    if (MOVES[id].shot === "bubble" && !MOVES[id].air && game.robot.state === "bubble") {
      id = gear!.empty!.jab!; // one at a time: he taps the bubble he already made
    }
    const move = (this.move = game.fighter.moves[id] ?? MOVES[id]);
    this.go("attack");
    this.attackCount++;
    this.hitsLanded = 0;
    this.returning = false;
    this.chainFor = 0;
    if (game.phase !== "shop") game.habits.note(id);

    if (move.cord) game.sound.play("zip");
    else if (move.shot === "bubble") game.sound.play(this.hand === "foam" ? "hose" : "blow");
    else game.sound.play(move.heavy || move.super ? "big" : "whoosh");
    if (gear?.ammo && !this.loaded && !move.air && id !== "kick" && !move.super) {
      game.sound.play("empty");
    }
    if (game.practice) game.say(move.name);
  }

  /** Does what the keys ask for, now that he is free to move. Returns whether he did anything. */
  private act() {
    const { game } = this;
    const { held, asked } = game.input;
    if (asked.super > 0 && this.honey >= 100) {
      asked.super = 0;
      this.honey = 0;
      this.start("whirl");
      this.safeFor = 66;
      game.sound.play("super");
      game.showBanner(`${game.fighter.superName}!`);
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
      this.vx = game.input.direction * 0.95;
      this.move = null;
      this.go("air");
      game.sound.play("jump");
      game.particles.dust(this.x, 3, 0.4);
      return true;
    }
    return false;
  }

  private strike() {
    const { game } = this;
    const { robot } = game;
    let move = this.move;
    if (!move) return;
    if (move.shot) {
      if (this.frame === move.releaseAt) game.shots.launch(move);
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
      robot.x,
      robot.state === "bubble"
        ? Math.max(robot.foe.height * 0.5, robot.halfWidth * 1.4)
        : robot.halfWidth,
      robot.y,
      robot.y + robot.height,
    );
    if (!lands) return;
    this.hitsLanded++;
    // the super move hits with whatever he holds
    robot.hurt(
      move.super && gear && !gear.thrown
        ? { ...move, effect: gear.effect, sound: gear.sound! }
        : move,
    );
  }

  /* ---------------- one step ---------------- */

  update() {
    const { game } = this;
    const { held, asked } = game.input;
    this.previousX = this.x;
    this.previousY = this.y;
    this.frame++;
    if (this.safeFor > 0) this.safeFor--;
    if (this.chainFor > 0) this.chainFor--;
    this.refillAmmo();
    if (this.wanted !== null && this.canSwap) this.take(this.wanted);

    if (game.phase === "intro" || game.phase === "title") this.vx *= 0.7;
    else {
      switch (this.state) {
        case "stance":
        case "walk":
        case "duck":
          this.stand();
          break;
        case "guard":
          this.vx *= 0.7;
          this.faceRobot();
          if (!held.block) this.go("stance");
          else if (asked.punch > 0 || asked.kick > 0 || asked.super > 0) this.act();
          break;
        case "attack":
          if (this.attack()) return;
          this.strike();
          break;
        case "air":
          this.vx = lerp(this.vx, game.input.direction * 0.95, 0.05);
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
        default:
          this.vx *= 0.8;
      }
    }
    this.x += this.vx * FRAME;
  }

  private get canSwap() {
    if (this.state === "air") return !this.move;
    return ["stance", "walk", "duck", "guard", "land", "bow"].includes(this.state);
  }

  private faceRobot() {
    this.facing = this.game.robot.x >= this.x ? 1 : -1;
  }

  private stand() {
    const { input } = this.game;
    this.faceRobot();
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
    const { held, asked } = this.game.input;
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
    const { asked } = this.game.input;
    if (this.move) return;
    for (const key of ATTACK_KEYS) {
      if (asked[key] <= 0) continue;
      asked[key] = 0;
      this.start(key === "kick" ? "fly" : "hammer");
      return;
    }
  }

  private fall(softly = false) {
    this.y += this.vy * FRAME;
    this.vy -= GRAVITY * FRAME;
    if (this.y > 0 || this.vy >= 0) return;
    this.y = 0;
    this.vy = 0;
    this.game.sound.play("land");
    this.game.particles.dust(this.x, 3, 0.4);
    if (softly) return;
    this.move = null;
    this.go("land");
  }

  private tumble() {
    const { game } = this;
    this.vx *= this.frame < 14 ? 0.97 : 0.8;
    if (this.y > 0) {
      this.vy -= GRAVITY * FRAME;
      this.y = Math.max(0, this.y + this.vy * FRAME);
    }
    if (this.frame === 16) {
      game.sound.play("land");
      game.particles.dust(this.x - this.facing * 0.06, 7, 0.8);
      game.shakeBy(5);
    }
    if (this.frame >= 48) this.go(this.hp <= 0 ? "sit" : "getup");
  }

  /* ---------------- being hit ---------------- */

  /**
   * @param from who or what hits him; it learns whether it landed
   * @param low where the stars fly: at his feet, or at his chest
   */
  hurt(blow: Blow, from: { x: number; vx: number; landed?: boolean }, low = false) {
    const { game } = this;
    if (this.safeFor > 0 || ["knock", "getup", "sit", "win"].includes(this.state)) return;
    const away = Math.sign(this.x - from.x) || -this.facing;
    if (this.state === "guard" || this.state === "guardhit") {
      this.block(blow, from, away);
      return;
    }

    const damage = Math.round(blow.damage * game.robot.level.damage);
    this.hp = Math.max(0, this.hp - damage);
    from.landed = true;
    this.gainHoney(6);
    game.combo = 0;
    game.hitStop = blow.heavy ? 9 : 6;
    game.shakeBy(blow.heavy ? 9 : 4);
    game.sound.play("ouch");
    game.sound.play(blow.heavy ? "heavy" : "hit");
    const y = this.y + (low ? 0.12 : 0.46);
    game.particles.burst(this.x - away * 0.08, y, blow.heavy ? 8 : 5, blow.heavy);

    const shrugsOff =
      this.hp > 0 &&
      this.state === "attack" &&
      this.move?.tough &&
      !blow.heavy &&
      !blow.knocksDown &&
      this.frame <= this.move.active[1];
    if (shrugsOff) {
      game.hitStop = 4;
      return;
    }

    this.move = null;
    if (blow.knocksDown || this.hp <= 0 || this.y > 0.02) {
      this.go("knock");
      this.vx = away * Math.max(1.2, blow.push);
      this.vy = 1.5;
      if (this.y <= 0) this.y = 0.001;
      if (blow.heavy) game.say(game.random.pick(["Bonk!", "Whoops!", "Oof!"]), 60);
    } else {
      this.go("hit");
      this.stun = blow.stun;
      this.vx = away * blow.push;
      this.hitHigh =
        blow.height !== "low" && (blow.height === "high" || this.attackCount % 2 === 1);
      this.attackCount++;
    }
    if (this.hp <= 0) game.finishRound(false);
  }

  private block(blow: Blow, from: { vx: number; landed?: boolean }, away: number) {
    const { game } = this;
    const damage = Math.ceil(blow.damage * game.robot.level.damage * 0.15);
    this.hp = Math.max(1, this.hp - damage);
    from.landed = true;
    this.go("guardhit");
    this.vx = away * (blow.push * 0.55 + 0.35);
    from.vx = -away * 0.5;
    game.hitStop = 5;
    game.sound.play("block");
    game.particles.emit(game.particles.pictures.ring, {
      x: this.x + this.facing * 0.17,
      y: 0.5,
      from: 0.1,
      to: 0.32,
      life: 11,
      tint: "#bfe6ff",
    });
    this.gainHoney(3);
  }

  /** Fills the honey bar: a little for every hit, and more for hard ones. */
  gainHoney(amount: number, extra = 0) {
    this.honey = Math.min(100, this.honey + amount + extra);
  }
}
