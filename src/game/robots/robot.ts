import { Color } from "three";
import type { Attack, AttackId, Foe, Pose } from "../data/foes";
import { LEVELS, type Level } from "../data/levels";
import type { Move } from "../data/moves";
import { IMPACTS } from "../effects/impacts";
import type { Game } from "../game";
import type { Shot } from "../gear/shots";
import { gearIn } from "../fighter/player";
import { boxHits, clamp, ease, FRAME, lerp, MAT_EDGE } from "../math";
import type { Facing, GearId } from "../types";
import { poseRobot } from "./poses";
import type { RobotRig } from "./rig";

export type RobotState =
  | "free"
  | "attack"
  | "guard"
  | "guardhit"
  | "hit"
  | "air"
  | "bubble"
  | "down"
  | "rise"
  | "dizzy"
  | "off"
  | "win";

const GRAVITY = 8.6;
/** Closer than this, he can be hit, and he can hit. */
const CLOSE = 0.66;
const WATER = new Color();
/** How much longer or shorter a bubble holds him, by level. */
const TRAP_LENGTH = [1.15, 1, 0.9, 0.8];

/** A wind-up robot in a fight. */
export class Robot {
  readonly foe: Foe;
  readonly halfWidth: number;
  level: Level = LEVELS[0];
  hp: number;
  maxHp: number;

  x = 0.6;
  y = 0;
  vx = 0;
  vy = 0;
  previousX = 0.6;
  previousY = 0;
  facing: Facing = -1;
  state: RobotState = "free";
  /** Steps since he entered this state. */
  frame = 0;
  attack: Attack | null = null;
  strides = 0;
  stun = 0;
  hitHigh = false;
  /** Nothing hurts him for this many steps. */
  safeFor = 0;
  /** Steps left of lighting up after a hit. */
  flash = 0;
  /** An attack of his hit the fighter. */
  landed = false;
  /** The pose on screen, which glides towards the one he wants. */
  readonly pose: Pose;

  /** Steps he stays soaked, and the colour if it was paint. */
  wet = 0;
  wetTint: string | undefined;
  private lag = 0;

  /** Steps he stays trapped, in what, and how many light hits it still takes. */
  trapFor = 0;
  trapGear: GearId = "bubble";
  private trapSkin = 0;
  wobble = 0;
  /** Too soapy to be trapped again. */
  soapy = 0;
  private landSoftly = false;
  private trapExplained = false;

  /* what he is up to */
  wait = 60;
  private plan: Attack | null = null;
  private patience = 0;
  private stepping: { speed: number; frames: number } | null = null;
  private attackAfterStep = false;
  private holdGuardFor = 0;
  private dizzyFor = 66;
  /** Light hits don't stop the attack he answers with. */
  private grit = false;
  private chained = 0;
  private windowsHit: boolean[] = [];
  private blockedInARow = 0;
  private juggled = 0;
  private lastAttack: AttackId | null = null;
  private leapFrom = 0;
  private leapTo = 0;

  /* the fighter's attack, jump and miss that he has already thought about */
  private noticedAttack = 0;
  private noticedJump = 0;
  private noticedMiss = 0;

  constructor(
    private readonly game: Game,
    readonly rig: RobotRig,
  ) {
    this.foe = rig.foe;
    this.halfWidth = this.foe.halfWidth;
    this.hp = this.maxHp = this.foe.hp;
    this.pose = { ...this.foe.idle };
    this.setLevel();
  }

  /** A new level keeps the share of wind he has left. */
  setLevel() {
    const share = this.hp / this.maxHp;
    this.level = LEVELS[this.game.practice ? 0 : this.game.level];
    this.maxHp = Math.round(this.foe.hp * this.level.hp);
    this.hp = Math.max(this.hp > 0 ? 1 : 0, Math.round(this.maxHp * share));
  }

  get height() {
    if (this.state === "attack") {
      const { crouchHeight, rush } = this.attack!;
      if (crouchHeight && this.frame > rush![0]) return crouchHeight;
    }
    return this.state === "down" || this.state === "rise" ? 0.2 : this.foe.height;
  }

  get angry() {
    return this.hp < this.maxHp * this.level.angryBelow;
  }

  private get gap() {
    return Math.abs(this.game.player.x - this.x);
  }

  go(state: RobotState) {
    this.state = state;
    this.frame = 0;
  }

  stopAndWait(x: number) {
    this.x = this.previousX = x;
    this.y = this.previousY = 0;
    this.vx = 0;
    this.hp = this.maxHp;
    this.wet = this.soapy = this.safeFor = 0;
    this.attack = null;
    this.go("free");
  }

  private facePlayer() {
    this.facing = this.game.player.x >= this.x ? 1 : -1;
  }

  /* ---------------- attacks ---------------- */

  /**
   * @param grit light hits won't stop it
   * @param chained how many attacks it follows straight on from
   */
  private begin(attack: Attack, grit = false, chained = 0) {
    this.attack = attack;
    this.grit = grit;
    this.chained = chained;
    this.blockedInARow = 0;
    this.plan = null;
    this.stepping = null;
    this.windowsHit = [];
    this.landed = false;
    this.lastAttack = attack.id;
    this.go("attack");
    // tougher levels skip part of the wind-up, never the last quarter of a second
    const strikes = attack.hits[0][0];
    const skipped = strikes * (this.level.quickness + (chained ? 0.18 : 0));
    this.frame = Math.round(Math.max(0, Math.min(strikes - 15, skipped)));
    this.game.sound.play("warn");
  }

  private find(id: AttackId) {
    return this.foe.attacks.find((attack) => attack.id === id)!;
  }

  /** What he strikes back with. */
  private counter() {
    return this.find(this.game.random.pick(this.foe.counters));
  }

  private guard(frames: number) {
    this.go("guard");
    this.holdGuardFor = frames;
  }

  /** On his feet again after a hit: he strikes back, guards, steps away or waits. */
  private recover(fromFloor = false) {
    const { game } = this;
    const { next } = game.random;
    this.go("free");
    if (game.practice || game.phase !== "fight") {
      this.wait = 30;
      return;
    }
    const [strike, guard, step] = this.foe.nerve.map((v) => v * this.level.nerve);
    const mood = next() * (fromFloor ? 0.68 : 1);
    if (this.gap < 0.72 && mood < strike) this.begin(this.counter(), true);
    else if (mood < strike + guard) this.guard(18 + next() * 22);
    else if (mood < strike + guard + step) {
      this.stepping = { speed: -1.9, frames: 15 };
      this.safeFor = 8;
    } else this.wait = 5 + next() * 14;
  }

  /** Out of a close swing, or in under a long one. */
  private dash(gap: number) {
    const inwards = gap > CLOSE;
    this.stepping = inwards
      ? { speed: 2.9, frames: Math.round(clamp((gap - 0.42) * 46, 8, 26)) }
      : { speed: -2.3, frames: 13 };
    this.safeFor = inwards ? 14 : 9;
    this.attackAfterStep = inwards;
    this.game.particles.dust(this.x, 4, 0.6);
  }

  /** A big bubble or a blast of foam got him. */
  trap(shot: Shot) {
    const { game } = this;
    const foam = shot.gear === "foam";
    this.go("bubble");
    this.trapGear = shot.gear;
    this.attack = null;
    this.plan = null;
    this.stepping = null;
    this.trapSkin = 4;
    this.trapFor = Math.round((this.foe.kind === "clunk" ? 92 : 118) * TRAP_LENGTH[game.level]);
    this.vx = shot.direction * (foam ? 0.05 : 0.12);
    if (foam) IMPACTS.foam(game.particles, game.random, this.x, this.foe.height * 0.35, 12);
    game.sound.play(foam ? "pff" : "trap");
    game.hitStop = 3;
    game.combo = 0;
    if (this.hp > 0 && !this.trapExplained) {
      this.trapExplained = true;
      game.say("Trapped! Now hit him", 130);
    }
  }

  private burstTrap() {
    const { x, y, foe, trapGear } = this;
    this.game.shots.pop(
      { x, y: y + foe.height * 0.45, gear: trapGear },
      trapGear === "foam" ? 14 : 7,
    );
    this.soapy = 170;
  }

  /* ---------------- one step ---------------- */

  update() {
    this.previousX = this.x;
    this.previousY = this.y;
    if (this.soapy > 0) this.soapy--;
    if (this.wet > 0 && this.drip()) return;
    this.frame++;
    if (this.safeFor > 0) this.safeFor--;
    if (this.flash > 0) this.flash--;
    this.act();
    this.x += this.vx * FRAME;
  }

  /** Soaked, he misses about one step in three. Returns true when this is one of them. */
  private drip() {
    const { particles, random } = this.game;
    this.wet--;
    if (this.wet % 9 === 0) {
      const { drip, drop } = particles.pictures;
      particles.emit(this.wetTint ? drip : drop, {
        tint: this.wetTint,
        x: this.x + (random.next() - 0.5) * this.halfWidth * 2,
        y: this.y + this.foe.height * (0.3 + random.next() * 0.5),
        vy: -0.2,
        gravity: 3,
        from: 0.035,
        to: 0.03,
        life: 16,
      });
    }
    if (!["free", "attack", "guard"].includes(this.state)) return false;
    this.lag += 0.36;
    if (this.lag < 1) return false;
    this.lag -= 1;
    return true;
  }

  private act() {
    const { game } = this;
    const { gap } = this;
    switch (this.state) {
      case "free":
        this.facePlayer();
        if (game.phase === "fight" && !game.practice) this.think(gap);
        else {
          this.vx *= 0.8;
          if (game.practice && this.hp < this.maxHp && this.frame > 70) this.hp++;
        }
        break;
      case "attack":
        this.runAttack(this.attack!, gap);
        break;
      case "guard":
        this.vx *= 0.7;
        this.facePlayer();
        if (--this.holdGuardFor <= 0) {
          this.go("free");
          this.wait = Math.min(this.wait, 14);
        }
        break;
      case "guardhit":
        this.vx *= 0.86;
        if (this.frame >= 12) this.guard(8 + game.random.next() * 10);
        break;
      case "hit":
        this.vx *= 0.88;
        if (this.frame >= this.stun) this.recover();
        break;
      case "air":
        this.fall();
        break;
      case "bubble":
        this.float();
        break;
      case "down":
        this.vx *= 0.8;
        if (this.frame >= (this.angry ? 22 : 34)) this.go("rise");
        break;
      case "rise":
        this.vx = 0;
        if (this.frame >= 26) {
          this.juggled = 0;
          this.recover(true);
          this.safeFor = Math.max(this.safeFor, 12);
        }
        break;
      case "dizzy":
        this.reel();
        break;
      default:
        this.vx *= 0.85;
    }
  }

  private fall() {
    const { game } = this;
    this.vy -= GRAVITY * FRAME;
    this.y += this.vy * FRAME;
    if (this.y > 0 || this.vy >= 0) return;
    this.y = 0;
    game.sound.play("land");
    game.particles.dust(this.x, 6, 0.7);
    game.shakeBy(4);
    if (this.hp <= 0) this.go("off");
    else if (this.landSoftly) {
      this.landSoftly = false;
      this.go("hit");
      this.stun = 12;
      this.hitHigh = false;
    } else this.go("down");
  }

  private float() {
    this.vx *= 0.96;
    if (this.wobble > 0) this.wobble--;
    const height = this.trapGear === "foam" ? 0 : 0.13 + 0.03 * Math.sin(this.frame * 0.09);
    this.y = lerp(this.y, height, 0.07);
    if (--this.trapFor > 0) return;
    this.burstTrap();
    this.landSoftly = true;
    this.vy = 0.1;
    this.go("air");
  }

  private reel() {
    const { particles, random } = this.game;
    this.vx *= 0.8;
    if (this.frame % 16 === 1) {
      particles.emit(particles.pictures.star, {
        x: this.x + (random.next() - 0.5) * 0.2,
        y: this.foe.height + 0.05,
        vy: 0.25,
        from: 0.07,
        to: 0.03,
        life: 28,
        spin: 4,
      });
    }
    if (this.frame < this.dizzyFor) return;
    this.dizzyFor = 66;
    this.go("free");
    this.wait = 20;
  }

  /** Walks towards the fighter, or away from him below zero. */
  private walk(speed: number) {
    const wanted =
      this.facing *
      speed *
      this.foe.walk *
      this.level.walk *
      (this.angry ? 1.2 : 1) *
      (speed < 0 ? 0.85 : 1);
    this.vx = lerp(this.vx, wanted, 0.25);
  }

  /* ---------------- thinking ---------------- */

  private think(gap: number) {
    const { player, habits } = this.game;
    if (player.state === "knock" || player.state === "getup") {
      this.plan = null;
      this.wait = Math.max(this.wait, 18);
      this.walk(gap < 0.95 ? -1 : 0);
      return;
    }
    if (this.stepping) {
      this.finishStep(this.stepping, gap);
      return;
    }
    // the more you hurry him, the more he guards
    const hurried = clamp((habits.heat - 2.2) / 5, 0, 0.6);
    if (
      this.answerAttack(gap, hurried) ||
      this.answerJump(gap) ||
      this.answerShot(gap, hurried) ||
      this.punishMiss(gap)
    ) {
      return;
    }
    if (this.plan) this.followPlan(this.plan, gap);
    else if (--this.wait > 0) this.keepDistance(gap);
    else this.makePlan(gap, hurried);
  }

  private finishStep(step: { speed: number; frames: number }, gap: number) {
    this.walk(step.speed);
    if (--step.frames > 0) return;
    this.stepping = null;
    if (!this.attackAfterStep) return;
    this.attackAfterStep = false;
    if (gap < CLOSE) this.begin(this.counter(), true);
  }

  /** Guards or steps away from a swing, once per swing, if he notices in time. */
  private answerAttack(gap: number, hurried: number) {
    const { player, habits, random } = this.game;
    const { foe, level } = this;
    const move = player.state === "attack" && !player.move!.shot ? player.move! : null;
    if (!move || player.attackCount === this.noticedAttack) return false;
    if (player.frame < Math.max(3, foe.reaction + level.reaction)) return false;
    this.noticedAttack = player.attackCount;

    const reach = move.cord ? 1.0 : gearIn(player.hand) && move.usesGear ? move.reach + 0.12 : 0.6;
    if (gap >= Math.max(CLOSE, reach + this.halfWidth * 0.4) || move.super) return false;
    const mood = random.next();
    const guards =
      foe.guard * level.guard +
      foe.learning * level.learning * habits.leaning +
      hurried * 0.7 +
      (this.angry ? 0.06 : 0);
    if (mood < guards) {
      this.guard(20 + random.next() * 16);
      return true;
    }
    if (mood < guards + level.dodge * (gap > CLOSE ? 1.8 : 1)) {
      this.dash(gap);
      return true;
    }
    return false;
  }

  private answerJump(gap: number) {
    const { player, random } = this.game;
    const above = player.state === "air" && player.y > 0.16 && gap < 0.85;
    if (!above || player.attackCount === this.noticedJump) return false;
    this.noticedJump = player.attackCount;
    if (random.next() >= this.level.antiAir) return false;
    if (random.next() < 0.7) this.guard(30);
    else this.stepping = { speed: -2, frames: 18 };
    return true;
  }

  private answerShot(gap: number, hurried: number) {
    const { habits, random, shots } = this.game;
    const { foe, level } = this;
    const shot = shots.list.find(
      (s) =>
        !s.noticed &&
        s.direction * (this.x - s.x) > 0 &&
        Math.abs(s.x - this.x) < 0.42 + this.halfWidth,
    );
    if (!shot) return false;
    shot.noticed = true;
    const mood = random.next();
    if (shot.kind === "bubble") {
      // a quick punch bursts it before it reaches him
      const punch = foe.attacks.find(({ id }) => id === "jab" || id === "poke");
      if (mood >= level.guard * 0.24 || !punch) return false;
      this.begin(punch);
      this.frame = Math.max(this.frame, punch.hits[0][0] - 8);
      return true;
    }
    const guards =
      foe.guard * level.guard * 0.9 +
      foe.learning * level.learning * 1.3 * habits.leaning +
      hurried * 0.4;
    if (mood < guards) {
      this.guard(24);
      return true;
    }
    if (mood < guards + level.dodge * 1.6) {
      this.dash(gap);
      return true;
    }
    return false;
  }

  /** Strikes back when a big swing misses him. */
  private punishMiss(gap: number) {
    const { player, random } = this.game;
    const move = player.state === "attack" ? player.move! : null;
    if (!move?.heavy || player.hitsLanded || gap >= 0.75) return false;
    const missed = player.frame > move.active[1] && player.frame < move.active[1] + 6;
    if (!missed || player.attackCount === this.noticedMiss) return false;
    this.noticedMiss = player.attackCount;
    if (random.next() >= this.foe.nerve[0] * this.level.nerve + 0.15) return false;
    this.begin(this.counter());
    return true;
  }

  private followPlan(attack: Attack, gap: number) {
    const reach = attack.maxGap - 0.03;
    if (gap <= reach && gap >= attack.minGap - 0.05) {
      this.begin(attack);
      return;
    }
    this.walk(gap > reach ? 1 : -1);
    if (--this.patience <= 0) this.plan = null;
  }

  private keepDistance(gap: number) {
    const { foe } = this;
    const longRange = gearIn(this.game.player.hand)?.longRange;
    const likes =
      (longRange ? Math.min(foe.likesGap, 0.62) : foe.likesGap) +
      0.1 * Math.sin(this.frame * 0.03 + this.x * 3);
    this.walk(gap > likes + 0.1 ? 1 : gap < likes - 0.14 ? -0.8 : 0);
  }

  /** Weighs his attacks against guarding, stepping back and stepping in, and draws one. */
  private makePlan(gap: number, hurried: number) {
    const { player, habits, random } = this.game;
    const { foe, level } = this;
    const near = gap < CLOSE;
    const options: [weight: number, choose: () => void][] = foe.attacks.map((attack) => [
      this.appeal(attack, gap, player.state),
      () => {
        this.plan = attack;
        this.patience = 70;
      },
    ]);
    const guardWeight =
      1.0 + 3 * foe.guard * level.guard + 2.6 * foe.learning * level.learning * habits.leaning;
    options.push(
      [near ? guardWeight + 3 * hurried : 0.1, () => this.guard(26 + random.next() * 26)],
      [near ? 1.1 : 0.3, () => (this.stepping = { speed: -1, frames: 18 + random.next() * 18 })],
      [
        gap > 1.1 ? 1.4 : 0.5,
        () => (this.stepping = { speed: 1, frames: 16 + random.next() * 14 }),
      ],
    );
    let draw = random.next() * options.reduce((sum, [weight]) => sum + weight, 0);
    for (const [weight, choose] of options) {
      draw -= weight;
      if (draw > 0) continue;
      choose();
      break;
    }
    const [shortest, longest] = foe.pause;
    this.wait = lerp(shortest, longest, random.next()) * level.pause * (this.angry ? 0.72 : 1);
  }

  /** How good an idea an attack is right now. */
  private appeal(attack: Attack, gap: number, playerState: string) {
    let appeal = attack.weight;
    const off =
      gap > attack.maxGap ? gap - attack.maxGap : gap < attack.minGap ? attack.minGap - gap : 0;
    appeal *= off ? Math.max(0.08, 1 - off * 2.4) * 0.6 : 1;
    if (playerState === "duck") appeal *= attack.height === "high" ? 0.2 : 1.4;
    if (playerState === "air") appeal *= attack.height === "low" ? 0.15 : 1.1;
    if (playerState === "guard") appeal *= attack.heavy ? 1.5 : 0.75;
    if (attack.id === this.lastAttack) appeal *= 0.5;
    if (this.angry && attack.heavy) appeal *= 1.35;
    return appeal;
  }

  /* ---------------- attacking ---------------- */

  private runAttack(attack: Attack, gap: number) {
    const { frame } = this;
    if (attack.lunge && frame >= attack.lunge[0] && frame <= attack.lunge[1]) {
      const [from, to, metres] = attack.lunge;
      this.vx = (this.facing * metres) / ((to - from + 1) * FRAME);
    } else if (!attack.rush) this.vx *= 0.7;
    if (attack.hop && frame >= attack.hop[0] && frame <= attack.hop[1]) {
      const [from, to, height] = attack.hop;
      const u = (frame - from) / (to - from);
      this.y = 4 * height * (u * (1 - u));
    }
    if (attack.leap) this.leap(attack.leap);
    if (attack.rush && this.rush(attack.rush)) return;
    if (attack.hits[0] && frame === attack.hits[0][0] - 1) {
      this.game.sound.play(attack.sound ?? "whoosh");
    }
    if (attack.floorWaveAt === frame) this.sendWave();
    // a rush may have moved him on to a later frame; what follows still belongs to this one
    this.strike(attack, frame);
    this.finishAttack(attack, frame, gap);
  }

  /** Jumps onto the spot where the fighter is heading. */
  private leap([from, to, height]: readonly [number, number, number]) {
    const { frame, game } = this;
    const { player } = game;
    if (frame === from - 2) {
      this.leapFrom = this.x;
      this.leapTo = clamp(player.x + player.vx * 0.35, this.x - 1.5, this.x + 1.5);
      this.facePlayer();
      game.sound.play("jump");
    }
    if (frame >= from && frame <= to) {
      const u = (frame - from) / (to - from);
      this.x = lerp(this.leapFrom, this.leapTo, ease.inOut(u));
      this.vx = 0;
      this.y = 4 * height * u * (1 - u);
    }
    if (frame !== to) return;
    this.y = 0;
    game.sound.play("slam");
    game.particles.dust(this.x, 10, 1.2);
    game.shakeBy(8);
  }

  /** Runs across the mat. Returns true when he runs into the edge and gets dizzy. */
  private rush([from, to, speed]: readonly [number, number, number]) {
    const { frame, game } = this;
    if (frame < from || frame > to) {
      this.vx *= 0.82;
      return false;
    }
    this.vx = this.facing * speed;
    if (frame % 5 === 0) game.particles.dust(this.x - this.facing * 0.15, 2, 0.6);
    if (Math.abs(this.x) >= MAT_EDGE - 0.02 && this.x * this.facing > 0) {
      this.vx = -this.facing * 1.2;
      this.go("dizzy");
      game.sound.play("clank");
      game.particles.nuts(this.x, 0.6, 5);
      game.shakeBy(8);
      return true;
    }
    if (this.windowsHit[0] && frame > from + 4) this.frame = Math.max(frame, to);
    return false;
  }

  private sendWave() {
    const { game } = this;
    game.waves.push({ x: this.x + this.facing * 0.55, direction: this.facing, age: 0, hit: false });
    game.sound.play("slam");
    game.shakeBy(10);
    game.particles.dust(this.x + this.facing * 0.5, 10, 1.3);
  }

  private strike(attack: Attack, frame: number) {
    const { player, fighter, shots } = this.game;
    attack.hits.forEach(([from, to, near, far, low, high], i) => {
      if (frame < from || frame > to) return;
      const box = [near, far, this.y + low, this.y + high] as const;
      for (const shot of shots.list) {
        if (shot.kind === "balloon") continue;
        const { x, y, radius } = shot;
        if (boxHits(this.x, this.facing, box, x, radius, y - radius, y + radius)) shot.burst = true;
      }
      if (this.windowsHit[i]) return;
      const feet = player.y + (player.y > 0.02 ? 0.06 : 0);
      const head = player.y + player.height;
      if (!boxHits(this.x, this.facing, box, player.x, fighter.halfWidth, feet, head)) return;
      this.windowsHit[i] = true;
      player.hurt(attack, this, attack.height === "low");
    });
  }

  /** Goes straight on into another attack, or stops. */
  private finishAttack(attack: Attack, frame: number, gap: number) {
    const { game } = this;
    const { player, random } = game;
    const lastHit = attack.hits[attack.hits.length - 1]?.[1] ?? 0;
    const mayChain =
      this.chained < (game.level > 2 ? 3 : 2) &&
      game.phase === "fight" &&
      !game.practice &&
      frame === Math.round(lerp(lastHit, attack.length, 0.45)) &&
      !["knock", "getup", "sit"].includes(player.state);
    if (mayChain && random.next() < this.level.followUp * (this.landed ? 1.25 : 0.8)) {
      const id = random.pick(this.foe.followUps[attack.id] ?? []);
      const next = id && this.find(id);
      if (next && gap < next.maxGap + 0.12) {
        this.facePlayer();
        this.y = 0;
        this.begin(next, false, this.chained + 1);
        return;
      }
    }
    if (frame < attack.length - (attack.length - lastHit) * (this.level.quickness * 0.9)) return;
    this.y = 0;
    this.chained = 0;
    this.go("free");
    const [shortest, longest] = this.foe.pause;
    this.wait =
      lerp(shortest, longest, random.next()) * this.level.pause * (this.angry ? 0.5 : 0.7);
  }

  /* ---------------- being hit ---------------- */

  /** @param shot what hit him, when it wasn't the fighter himself */
  hurt(move: Move, shot?: Shot) {
    const { game } = this;
    const { player, random } = game;
    if (game.phase !== "fight" || this.safeFor > 0) return;
    if (["down", "rise", "off"].includes(this.state)) return;
    const away = shot ? shot.direction : Math.sign(this.x - player.x) || player.facing;
    const y = shot ? shot.y : player.y + (move.height[0] + move.height[1]) / 2;
    const x = this.x - away * this.halfWidth * 0.7;
    if (move.super) this.facePlayer();
    if (move.soak) {
      this.wet = Math.max(this.wet, this.state === "guard" ? move.soak * 0.6 : move.soak);
      this.wetTint = shot?.tint;
    }

    // the same long shot again and again: he sees it coming
    const fromAfar = (move.cord || move.shot) && !move.low && Math.abs(this.x - player.x) > 0.6;
    if (fromAfar && this.state === "free" && !game.practice) {
      const { foe, level } = this;
      const learned = foe.learning * level.learning * 1.7 * game.habits.leaning;
      if (random.next() < clamp(0.1 + foe.guard * level.guard + learned, 0, 0.85)) this.guard(16);
    }

    if (this.state === "guard" && !move.low && !move.super && !move.breaksGuard) {
      this.takeOnGuard(move, away, x, y, !!shot);
      return;
    }
    if (this.state === "guard" && move.breaksGuard) {
      this.loseGuard(move, away, x, y);
      return;
    }
    if (this.state === "bubble") {
      const bursts =
        move.heavy ||
        move.super ||
        move.shot ||
        move.air ||
        --this.trapSkin <= 0 ||
        this.hp <= move.damage * 1.3;
      if (!bursts) {
        this.takeInTrap(move, away, x, y);
        return;
      }
      this.burstTrap();
      this.attack = null;
      move = {
        ...move,
        damage: Math.round(move.damage * 1.5) + 8,
        lift: Math.max(move.lift ?? 0, 1.9),
        push: Math.max(0.9, Math.abs(move.push)),
        word: this.trapGear === "foam" ? "FOOMP!" : "POP!",
        hitStop: 9,
      };
    }
    this.take(move, away, x, y, shot);
  }

  private takeOnGuard(move: Move, away: number, x: number, y: number, thrown: boolean) {
    const { game } = this;
    const { player, particles } = game;
    this.go("guardhit");
    this.vx = away * Math.abs(move.push) * 0.8;
    if (!thrown && !move.cord) player.vx = -away * 0.7;
    game.hitStop = 4;
    game.sound.play(move.usesGear ? move.sound : "clank");
    particles.emit(particles.pictures.ring, {
      x,
      y,
      from: 0.1,
      to: 0.3,
      life: 10,
      tint: "#cfe9ff",
    });
    this.hp = Math.max(1, this.hp - 1);
    player.gainHoney(3);
    game.stats.guarded++;

    const { gap } = this;
    if (gap > 0.62 && !game.practice && game.random.next() < 0.3 + this.level.followUp * 0.7) {
      this.go("free");
      this.dash(gap);
      return;
    }
    if (++this.blockedInARow >= (this.foe.kind === "clunk" ? 2 : 3) && !game.practice) {
      this.begin(this.counter(), true);
      if (move.heavy) player.vx *= 1.5;
      return;
    }
    if (game.practice) game.say("Blocked");
    else if (game.stats.guarded === 3) game.say("He’s guarding! Go low", 130);
  }

  private loseGuard(move: Move, away: number, x: number, y: number) {
    const { game } = this;
    this.go("dizzy");
    this.dizzyFor = 54;
    this.vx = away * 0.5;
    this.flash = 6;
    this.hp = Math.max(1, this.hp - Math.round(move.damage * 0.6));
    game.hitStop = move.hitStop;
    game.sound.play(move.sound);
    game.sound.play("crack");
    game.particles.burst(x, y, 9, true);
    game.particles.nuts(x, y, 5);
    game.shakeBy(8);
    game.crowd.cheer(1);
    game.combo = 1;
    game.comboTimer = 80;
    game.say("Guard popped open!", 130);
  }

  /** A light hit while he is trapped: it holds him longer. */
  private takeInTrap(move: Move, away: number, x: number, y: number) {
    const { game } = this;
    const damage = Math.max(1, Math.round(move.damage * 1.3));
    this.hp = Math.max(1, this.hp - damage);
    if (game.practice && this.hp <= 1) this.hp = this.maxHp;
    this.trapFor += 16;
    this.vx = away * 0.25;
    this.wobble = 12;
    this.flash = 5;
    game.addToCombo(80);
    game.player.gainHoney(4, damage * 0.8);
    game.hitStop = move.hitStop;
    game.sound.play(move.sound);
    game.particles.burst(x, y, 4);
    IMPACTS[this.trapGear === "foam" ? "foam" : "soap"](game.particles, game.random, x, y, 3);
    game.crowd.cheer(0.4);
  }

  private take(move: Move, away: number, x: number, y: number, shot?: Shot) {
    const { game } = this;
    const { player, particles, random, sound } = game;
    const striking = this.state === "attack" && this.frame <= this.attack!.hits[0][1];
    const armored =
      striking &&
      (this.attack!.armor || this.grit) &&
      (!move.heavy || (this.grit && this.foe.kind === "clunk")) &&
      !move.super;
    const stunned = ["hit", "air", "dizzy", "guardhit", "bubble"].includes(this.state);
    if (!stunned && !move.super) game.combo = 0;
    if (move.super && game.comboTimer <= 0) game.combo = 0;
    game.addToCombo(70);

    let damage = Math.max(
      1,
      Math.round(
        move.damage * Math.max(0.5, 1 - 0.07 * Math.max(0, game.combo - 3)) * (armored ? 0.6 : 1),
      ),
    );
    const lastOfSuper = !!move.super && player.frame >= move.active[1] - move.repeatsEvery!;
    if (lastOfSuper) damage += 6;
    this.hp = Math.max(0, this.hp - damage);
    if (game.practice && this.hp <= 0) this.hp = this.maxHp;
    const honey = player.honey;
    if (!move.super) player.gainHoney(4, damage * 0.8);
    if (honey < 100 && player.honey >= 100) sound.play("full");

    const big = move.heavy || move.air;
    game.hitStop = move.hitStop;
    this.flash = 5;
    sound.play(move.sound);
    if (!move.usesGear && random.next() < 0.5) sound.play("clank");
    particles.burst(x, y, big ? 8 : 4, big);
    particles.nuts(x, y, move.heavy ? 4 : 1);
    if (move.effect) IMPACTS[move.effect](particles, random, x, y, big ? 9 : 4, shot?.tint);
    game.shakeBy(move.heavy ? 7 : move.air ? 6 : 2);
    game.crowd.cheer(big ? 1 : 0.4);
    if (move.word || lastOfSuper) {
      const word =
        typeof move.word === "string" && !lastOfSuper
          ? move.word
          : random.pick(["POW!", "BOP!", "WHAM!", "BONK!"]);
      particles.emit(particles.word(word), {
        x: x + away * 0.16,
        y: Math.min(y + 0.3, 0.98),
        z: 0.34,
        vy: 0.22,
        from: 0.3,
        to: 0.3,
        pops: true,
        angle: (random.next() - 0.5) * 0.3,
        life: 34,
      });
    }

    if (this.hp <= 0) {
      this.attack = null;
      this.go("air");
      this.vy = 2.3;
      this.vx = away * 1.3;
      this.y = Math.max(this.y, 0.001);
      game.finishRound(true);
      return;
    }
    if (armored) {
      // a pillow or a pan still shoves him out of reach
      if (move.shoves) this.vx = away * move.push * 0.9;
      return;
    }

    let lift = lastOfSuper ? 2.6 : (move.lift ?? 0);
    let { push } = move;
    if (game.combo >= this.foe.comboLimit + this.level.comboLimit && !move.super) {
      lift = Math.max(lift, 1.7);
      push = Math.max(2.0, push);
    }
    if (this.state === "air" && ++this.juggled >= 2) this.safeFor = 70;
    this.plan = null;
    this.stepping = null;
    this.attack = null;
    const heavySet = this.foe.kind === "clunk";
    if (lift || this.y > 0.02) {
      this.go("air");
      this.vy = lift || 1.4;
      this.y = Math.max(this.y, 0.001);
      this.vx = away * push * (heavySet ? 0.7 : 1);
    } else {
      this.go("hit");
      this.stun = Math.max(10, move.stun - game.combo);
      this.hitHigh = move.height[0] > 0.3;
      this.vx = away * push * (1 + 0.1 * game.combo) * (heavySet ? 0.75 : 1);
    }
  }

  /** His paint: soaked, splashed with colour, or lighting up after a hit. */
  colour() {
    const soaked = (this.wetTint ? 0.8 : 0.62) * Math.min(1, this.wet / 40);
    WATER.set(this.wetTint ?? "#3f9cf5");
    for (const { material, dry } of this.rig.paintwork) {
      material.color.copy(dry).lerp(WATER, soaked);
      material.emissive.set(this.flash > 0 ? "#ffffff" : "#000000");
      material.emissiveIntensity = this.flash > 0 ? (0.22 * this.flash) / 5 : 0;
    }
  }

  /** @param time steps of the current phase, in seconds */
  updatePose(time: number) {
    poseRobot(this, time);
  }
}
