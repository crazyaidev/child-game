import { FOES, type Attack, type AttackId, type Foe } from "../data/foes";
import type { Level } from "../data/levels";
import type { Move } from "../data/moves";
import { boxHits, clamp, ease, FRAME, lerp, ARENA_EDGE, sway } from "../math";
import type { Facing, Triple } from "../types";
import type { Match } from "./match";
import { gearIn, type Player } from "./player";
import type { Shot } from "./shots";
import { loadState, saveState, type State } from "./state";
import type { Target } from "./target";
import { drainAt, TRANCE_SHARE } from "./trance";

export type RobotState =
  | "free"
  | "attack"
  | "guard"
  | "guardhit"
  | "hit"
  | "air"
  /** In a heap of foam. */
  | "buried"
  | "down"
  | "rise"
  | "dizzy"
  | "off"
  | "win";

const GRAVITY = 8.6;
/** Closer than this, he can be hit, and he can hit. For the size his numbers are for. */
const CLOSE = 0.66;
/** How much longer or shorter foam holds him, by level. */
const BURIED_FOR = [1.15, 1, 0.9, 0.8];

const scaled = (size: number, [from, to, metres]: Triple): Triple => [from, to, metres * size];

/** The same wooden man, taller, with a longer reach and longer steps. */
function cutTo(foe: Foe, size: number): Foe {
  return {
    ...foe,
    halfWidth: foe.halfWidth * size,
    height: foe.height * size,
    walk: foe.walk * size,
    likesGap: foe.likesGap * size,
    attacks: foe.attacks.map((attack) => ({
      ...attack,
      minGap: attack.minGap * size,
      maxGap: attack.maxGap * size,
      hits: attack.hits.map(
        ([from, to, near, far, low, high]) =>
          [from, to, near * size, far * size, low * size, high * size] as const,
      ),
      ...(attack.lunge && { lunge: scaled(size, attack.lunge) }),
      ...(attack.hop && { hop: scaled(size, attack.hop) }),
      ...(attack.leap && { leap: scaled(size, attack.leap) }),
      ...(attack.rush && { rush: scaled(size, attack.rush) }),
      ...(attack.crouchHeight && { crouchHeight: attack.crouchHeight * size }),
    })),
  };
}

/** A wooden man in a fight. In the code he is called a robot, because that is what he is: he moves by clockwork. */
export class Robot implements Target {
  level: Level;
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

  /** Steps he stays soaked, and the colour if it was paint. */
  wet = 0;
  wetTint: string | null = null;
  private lag = 0;

  /** Steps he stays buried in foam, and how many light hits it still takes. */
  buriedFor = 0;
  private foamLeft = 0;
  wobble = 0;
  /** Foam doesn't stick to him for this many steps. */
  private foamProof = 0;
  private landSoftly = false;
  private foamExplained = false;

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

  /** Whom he is after. Against two players he turns to whoever is closer, or has just hit him. */
  private targetIndex = 0;
  private grudge = 0;

  readonly foe: Foe;

  /**
   * @param place his place in the row of three
   * @param size how much bigger he is cut than his numbers say
   */
  constructor(
    private readonly match: Match,
    readonly place: number,
    readonly size: number,
  ) {
    this.foe = cutTo(FOES[place], size);
    this.hp = this.maxHp = this.foe.hp;
    this.level = match.robotLevel;
    this.setLevel();
  }

  save() {
    return saveState(this, ["match", "foe", "place", "size"]);
  }

  load(state: State) {
    loadState(this, state);
  }

  /** A new level keeps the share of wind he has left. */
  setLevel() {
    const share = this.hp / this.maxHp;
    this.level = this.match.robotLevel;
    this.maxHp = Math.round(this.foe.hp * this.level.hp * this.match.robotStrength);
    this.hp = Math.max(this.hp > 0 ? 1 : 0, Math.round(this.maxHp * share));
  }

  /** No health left. */
  get out() {
    return this.hp <= 0;
  }

  get height() {
    if (this.state === "attack") {
      const { crouchHeight, rush } = this.attack!;
      if (crouchHeight && this.frame > rush![0]) return crouchHeight;
    }
    return this.state === "down" || this.state === "rise" ? 0.2 : this.foe.height;
  }

  get halfWidth() {
    return this.foe.halfWidth;
  }

  get girth() {
    const { height, halfWidth } = this.foe;
    return this.buried ? Math.max(height * 0.5, halfWidth * 1.4) : halfWidth;
  }

  get middle() {
    return this.state === "off" ? 0.42 : this.y + Math.min(0.42, this.foe.height * 0.5);
  }

  get buried() {
    return this.state === "buried";
  }

  get inTheWay() {
    return !["off", "down", "buried"].includes(this.state);
  }

  get shakesOffFoam() {
    return this.foamProof > 0 || this.safeFor > 0 || !!this.attack?.rush;
  }

  get angry() {
    return this.hp < this.maxHp * this.level.angryBelow;
  }

  private get player() {
    return this.match.players[this.targetIndex];
  }

  private get close() {
    return CLOSE * this.size;
  }

  private get gap() {
    return Math.abs(this.player.x - this.x);
  }

  /** Against two, he has a look at both now and then. */
  private pickTarget() {
    const { players } = this.match;
    if (players.length < 2) return;
    if (this.grudge > 0) this.grudge--;
    const now = this.player;
    const other = players[1 - this.targetIndex];
    const closer = Math.abs(other.x - this.x) < Math.abs(now.x - this.x) - 0.25;
    if (other.out || !(now.out || (closer && this.grudge <= 0))) return;
    this.turnTo(other);
  }

  private turnTo(player: Player) {
    if (player.index === this.targetIndex) return;
    this.targetIndex = player.index;
    this.noticedAttack = this.noticedJump = this.noticedMiss = player.attackCount;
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
    this.wet = this.foamProof = this.safeFor = 0;
    this.attack = null;
    this.go("free");
  }

  private facePlayer() {
    this.facing = this.player.x >= this.x ? 1 : -1;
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
    this.match.fx.sound("warn");
  }

  private find(id: AttackId) {
    return this.foe.attacks.find((attack) => attack.id === id)!;
  }

  /** What he strikes back with. */
  private counter() {
    return this.find(this.match.random.pick(this.foe.counters));
  }

  private guard(frames: number) {
    this.go("guard");
    this.holdGuardFor = frames;
  }

  /** Something he does may still hit somebody who stands there. */
  menaces(x: number) {
    if (this.state !== "attack") return false;
    const { hits, lunge, rush, leap } = this.attack!;
    if (this.frame > Math.max(...hits.map(([, to]) => to), rush?.[1] ?? 0)) return false;
    const ahead = (x - this.x) * this.facing;
    const run = rush || leap ? 1.2 : (lunge?.[2] ?? 0);
    return ahead > -0.2 && ahead < Math.max(...hits.map(([, , , far]) => far)) + run + 0.3;
  }

  /** On his feet again after a hit: he strikes back, guards, steps away or waits. */
  private recover(fromFloor = false) {
    const { match } = this;
    const { next } = match.random;
    this.go("free");
    if (match.practice || match.phase !== "fight") {
      this.wait = 30;
      return;
    }
    const [strike, guard, step] = this.foe.nerve.map((v) => v * this.level.nerve);
    const mood = next() * (fromFloor ? 0.68 : 1);
    if (this.gap < 0.72 * this.size && mood < strike) this.begin(this.counter(), true);
    else if (mood < strike + guard) this.guard(18 + next() * 22);
    else if (mood < strike + guard + step) {
      this.stepping = { speed: -1.9, frames: 15 };
      this.safeFor = 8;
    } else this.wait = 5 + next() * 14;
  }

  /** Out of a close swing, or in under a long one. */
  private dash(gap: number) {
    const inwards = gap > this.close;
    this.stepping = inwards
      ? { speed: 2.9, frames: Math.round(clamp((gap - 0.42) * 46, 8, 26)) }
      : { speed: -2.3, frames: 13 };
    this.safeFor = inwards ? 14 : 9;
    this.attackAfterStep = inwards;
    this.match.fx.dust(this.x, 4, 0.6);
  }

  /** A blast of foam got him. */
  bury(shot: Shot) {
    const { match } = this;
    const { fx } = match;
    this.go("buried");
    this.attack = null;
    this.plan = null;
    this.stepping = null;
    this.foamLeft = 4;
    this.buriedFor = Math.round((this.foe.kind === "bronze" ? 92 : 118) * BURIED_FOR[match.level]);
    this.vx = shot.direction * 0.05;
    fx.impact("foam", this.x, this.foe.height * 0.35, 12);
    fx.sound("pff");
    match.hitStop = 3;
    match.players[shot.owner].combo = 0;
    if (this.hp > 0 && !this.foamExplained) {
      this.foamExplained = true;
      fx.say("He is stuck. Now hit him", shot.owner, 130);
    }
  }

  private burstOut() {
    const { x, y, foe } = this;
    this.match.shots.pop({ x, y: y + foe.height * 0.45 }, 14);
    this.foamProof = 170;
  }

  /* ---------------- one step ---------------- */

  update() {
    this.pickTarget();
    this.previousX = this.x;
    this.previousY = this.y;
    if (this.foamProof > 0) this.foamProof--;
    if (this.wet > 0 && this.drip()) return;
    this.frame++;
    if (this.safeFor > 0) this.safeFor--;
    if (this.flash > 0) this.flash--;
    this.act();
    this.x += this.vx * FRAME;
  }

  /** Soaked, he misses about one step in three. Returns true when this is one of them. */
  private drip() {
    const { fx, random } = this.match;
    this.wet--;
    if (this.wet % 9 === 0) {
      fx.emit("drip", {
        tint: this.wetTint ?? undefined,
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
    const { match } = this;
    const { gap } = this;
    switch (this.state) {
      case "free":
        this.facePlayer();
        if (match.phase === "fight" && !match.practice) this.think(gap);
        else {
          this.vx *= 0.8;
          if (match.practice && this.hp < this.maxHp && this.frame > 70) this.hp++;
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
        if (this.frame >= 12) this.guard(8 + match.random.next() * 10);
        break;
      case "hit":
        this.vx *= 0.88;
        if (this.frame >= this.stun) this.recover();
        break;
      case "air":
        this.fall();
        break;
      case "buried":
        this.sitInFoam();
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
    const { fx } = this.match;
    this.vy -= GRAVITY * FRAME;
    this.y += this.vy * FRAME;
    if (this.y > 0 || this.vy >= 0) return;
    this.y = 0;
    fx.sound("land");
    fx.dust(this.x, 6, 0.7);
    fx.shake(4);
    if (this.hp <= 0) this.go("off");
    else if (this.landSoftly) {
      this.landSoftly = false;
      this.go("hit");
      this.stun = 12;
      this.hitHigh = false;
    } else this.go("down");
  }

  private sitInFoam() {
    this.vx *= 0.96;
    if (this.wobble > 0) this.wobble--;
    this.y = lerp(this.y, 0, 0.07);
    if (--this.buriedFor > 0) return;
    this.burstOut();
    this.landSoftly = true;
    this.vy = 0.1;
    this.go("air");
  }

  private reel() {
    const { fx, random } = this.match;
    this.vx *= 0.8;
    if (this.frame % 16 === 1) {
      const { height, size } = this;
      fx.splinters(this.x + (random.next() - 0.5) * 0.2 * size, this.y + height * 0.8, 1);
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
    const { player } = this;
    const { habits } = this.match;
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
    if (gap < this.close) this.begin(this.counter(), true);
  }

  /** Guards or steps away from a swing, once per swing, if he notices in time. */
  private answerAttack(gap: number, hurried: number) {
    const { foe, level, player } = this;
    const { habits, random } = this.match;
    const move = player.state === "attack" && !player.move!.shot ? player.move! : null;
    if (!move || player.attackCount === this.noticedAttack) return false;
    if (player.frame < Math.max(3, foe.reaction + level.reaction)) return false;
    this.noticedAttack = player.attackCount;

    const reach = move.cord ? 1.2 : player.reachOf(move) + 0.12;
    if (gap >= Math.max(this.close, reach + this.halfWidth * 0.4) || move.rank === 4) return false;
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
    if (mood < guards + level.dodge * (gap > this.close ? 1.8 : 1)) {
      this.dash(gap);
      return true;
    }
    return false;
  }

  private answerJump(gap: number) {
    const { player } = this;
    const { random } = this.match;
    const above = player.state === "air" && player.y > 0.16 && gap < 0.85 * this.size;
    if (!above || player.attackCount === this.noticedJump) return false;
    this.noticedJump = player.attackCount;
    if (random.next() >= this.level.antiAir) return false;
    if (random.next() < 0.7) this.guard(30);
    else this.stepping = { speed: -2, frames: 18 };
    return true;
  }

  private answerShot(gap: number, hurried: number) {
    const { habits, random, shots } = this.match;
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
    if (shot.kind === "puff") {
      // a quick punch blows it apart before it reaches him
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
    const { player } = this;
    const { random } = this.match;
    const move = player.state === "attack" ? player.move! : null;
    if (!move || move.rank < 2 || player.hitsLanded || gap >= 0.75 * this.size) return false;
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
    const longRange = gearIn(this.player.hand)?.longRange;
    const likes =
      (longRange ? Math.min(foe.likesGap, 0.62 * this.size) : foe.likesGap) +
      0.1 * sway(this.frame * 0.03 + this.x * 3);
    this.walk(gap > likes + 0.1 ? 1 : gap < likes - 0.14 ? -0.8 : 0);
  }

  /** Weighs his attacks against guarding, stepping back and stepping in, and draws one. */
  private makePlan(gap: number, hurried: number) {
    const { foe, level, player } = this;
    const { habits, random } = this.match;
    const near = gap < this.close;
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
      this.match.fx.sound(attack.sound ?? "whoosh");
    }
    if (attack.floorWaveAt === frame) this.sendWave();
    // a rush may have moved him on to a later frame; what follows still belongs to this one
    this.strike(attack, frame);
    this.finishAttack(attack, frame, gap);
  }

  /** Jumps onto the spot where the fighter is heading. */
  private leap([from, to, height]: readonly [number, number, number]) {
    const { frame, player } = this;
    const { fx } = this.match;
    if (frame === from - 2) {
      this.leapFrom = this.x;
      this.leapTo = clamp(player.x + player.vx * 0.35, this.x - 1.5, this.x + 1.5);
      this.facePlayer();
      fx.sound("jump");
    }
    if (frame >= from && frame <= to) {
      const u = (frame - from) / (to - from);
      this.x = lerp(this.leapFrom, this.leapTo, ease.inOut(u));
      this.vx = 0;
      this.y = 4 * height * u * (1 - u);
    }
    if (frame !== to) return;
    this.y = 0;
    fx.sound("slam");
    fx.dust(this.x, 10, 1.2);
    fx.shake(8);
  }

  /** Runs across the mat. Returns true when he runs into the edge and gets dizzy. */
  private rush([from, to, speed]: readonly [number, number, number]) {
    const { frame } = this;
    const { fx } = this.match;
    if (frame < from || frame > to) {
      this.vx *= 0.82;
      return false;
    }
    this.vx = this.facing * speed;
    if (frame % 5 === 0) fx.dust(this.x - this.facing * 0.15, 2, 0.6);
    if (Math.abs(this.x) >= ARENA_EDGE - 0.02 && this.x * this.facing > 0) {
      this.vx = -this.facing * 1.2;
      this.go("dizzy");
      fx.sound("clank");
      fx.splinters(this.x, 0.6, 5);
      fx.shake(8);
      return true;
    }
    if (this.windowsHit[0] && frame > from + 4) this.frame = Math.max(frame, to);
    return false;
  }

  private sendWave() {
    const { fx, waves } = this.match;
    waves.push({ x: this.x + this.facing * 0.55, direction: this.facing, age: 0, hits: [] });
    fx.sound("slam");
    fx.shake(10);
    fx.dust(this.x + this.facing * 0.5, 10, 1.3);
  }

  private strike(attack: Attack, frame: number) {
    const { players, shots } = this.match;
    attack.hits.forEach(([from, to, near, far, low, high], i) => {
      if (frame < from || frame > to) return;
      const box = [near, far, this.y + low, this.y + high] as const;
      for (const shot of shots.list) {
        if (shot.kind === "thrown" || shot.kind === "gust") continue;
        const { x, y, radius } = shot;
        if (boxHits(this.x, this.facing, box, x, radius, y - radius, y + radius)) shot.burst = true;
      }
      if (this.windowsHit[i]) return;
      for (const player of players) {
        const feet = player.y + (player.y > 0.02 ? 0.06 : 0);
        const head = player.y + player.height;
        if (!boxHits(this.x, this.facing, box, player.x, player.halfWidth, feet, head)) continue;
        this.windowsHit[i] = true;
        player.hurt(attack, this, attack.height === "low");
      }
    });
  }

  /** Goes straight on into another attack, or stops. */
  private finishAttack(attack: Attack, frame: number, gap: number) {
    const { match, player } = this;
    const { random } = match;
    const lastHit = attack.hits[attack.hits.length - 1]?.[1] ?? 0;
    const mayChain =
      this.chained < (match.level > 2 ? 3 : 2) &&
      match.phase === "fight" &&
      !match.practice &&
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

  /* ---------------- in somebody's hands ---------------- */

  get graspable() {
    if (this.safeFor > 0 || this.y > 0.02) return false;
    return ["free", "guard", "guardhit", "hit", "dizzy", "attack"].includes(this.state);
  }

  /** Can't do anything for a moment. */
  stagger(steps: number) {
    this.attack = null;
    this.plan = null;
    this.stepping = null;
    this.go("hit");
    this.stun = steps;
    this.hitHigh = true;
    this.vx = 0;
  }

  seize(by: Player) {
    this.stagger(by.move!.grab!.release + 8);
    this.y = 0;
  }

  /** The Bronze Guard can be shoved, but nobody lifts him. */
  carry(x: number, y: number) {
    if (this.foe.kind === "bronze") return;
    this.x = x;
    this.y = y;
  }

  letFly(move: Move, by: Player) {
    this.y = 0;
    this.takeHit({ ...move, breaksGuard: false, push: Math.abs(move.push) }, by);
  }

  /* ---------------- being hit ---------------- */

  takeHit(move: Move, by: Player, shot?: Shot) {
    const { match } = this;
    const { random } = match;
    if (match.phase !== "fight" || this.safeFor > 0) return;
    if (["down", "rise", "off"].includes(this.state)) return;
    const away = shot ? shot.direction : Math.sign(this.x - by.x) || by.facing;
    const y = shot ? shot.y : by.y + (move.height[0] + move.height[1]) / 2;
    const x = this.x - away * this.halfWidth * 0.7;
    this.grudge = 90;
    this.turnTo(by);
    if (move.rank === 4) this.facePlayer();
    if (move.soak) {
      this.wet = Math.max(this.wet, this.state === "guard" ? move.soak * 0.6 : move.soak);
      this.wetTint = shot?.tint ?? null;
    }

    // the same long shot again and again: he sees it coming
    const fromAfar =
      (move.cord || move.shot) && !move.low && Math.abs(this.x - by.x) > 0.6 * this.size;
    if (fromAfar && this.state === "free" && !match.practice) {
      const { foe, level } = this;
      const learned = foe.learning * level.learning * 1.7 * match.habits.leaning;
      if (random.next() < clamp(0.1 + foe.guard * level.guard + learned, 0, 0.85)) this.guard(16);
    }

    if (this.state === "guard" && !move.low && move.rank < 4 && !move.breaksGuard) {
      this.takeOnGuard(move, by, away, x, y, !!shot);
      return;
    }
    if (this.state === "guard" && move.breaksGuard) {
      this.loseGuard(move, by, away, x, y);
      return;
    }
    if (this.state === "buried") {
      const bursts =
        move.rank > 1 ||
        move.shot ||
        move.air ||
        --this.foamLeft <= 0 ||
        this.hp <= move.damage * 1.3;
      if (!bursts) {
        this.takeInFoam(move, by, away, x, y);
        return;
      }
      this.burstOut();
      this.attack = null;
      move = {
        ...move,
        damage: Math.round(move.damage * 1.5) + 8,
        lift: Math.max(move.lift ?? 0, 1.9),
        push: Math.max(0.9, Math.abs(move.push)),
        hitStop: 9,
      };
    }
    this.take(move, by, away, x, y, shot);
  }

  private takeOnGuard(move: Move, by: Player, away: number, x: number, y: number, thrown: boolean) {
    const { match } = this;
    const { fx } = match;
    this.go("guardhit");
    this.vx = away * Math.abs(move.push) * 0.8;
    if (!thrown && !move.cord) by.vx = -away * 0.7;
    match.hitStop = 4;
    fx.sound(move.usesGear ? move.sound : "clank");
    fx.emit("ring", {
      x,
      y,
      from: 0.1,
      to: 0.3,
      life: 10,
      tint: "#cfe9ff",
    });
    this.hp = Math.max(1, this.hp - 1);
    by.gain(3);
    by.guarded++;

    const { gap } = this;
    if (
      gap > 0.62 * this.size &&
      !match.practice &&
      match.random.next() < 0.3 + this.level.followUp * 0.7
    ) {
      this.go("free");
      this.dash(gap);
      return;
    }
    if (++this.blockedInARow >= (this.foe.kind === "bronze" ? 2 : 3) && !match.practice) {
      this.begin(this.counter(), true);
      if (move.rank > 1) by.vx *= 1.5;
      return;
    }
    if (match.practice) fx.say("Blocked", by.index);
    else if (by.guarded === 3) fx.say("He’s guarding. Go low", by.index, 130);
  }

  private loseGuard(move: Move, by: Player, away: number, x: number, y: number) {
    const { match } = this;
    const { fx } = match;
    this.go("dizzy");
    this.dizzyFor = 54;
    this.vx = away * 0.5;
    this.flash = 6;
    this.hp = Math.max(1, this.hp - Math.round(move.damage * 0.6));
    match.hitStop = move.hitStop;
    fx.sound(move.sound);
    fx.sound("crack");
    fx.burst(x, y, 9, true);
    fx.splinters(x, y, 5);
    fx.shake(8);
    fx.stir(1);
    by.combo = 1;
    by.comboTimer = 80;
    fx.say("Guard popped open!", by.index, 130);
  }

  /** A light hit while he is trapped: it holds him longer. */
  private takeInFoam(move: Move, by: Player, away: number, x: number, y: number) {
    const { match } = this;
    const { fx } = match;
    const damage = Math.max(1, Math.round(move.damage * 1.3));
    this.hp = Math.max(1, this.hp - damage);
    if (match.practice && this.hp <= 1) this.hp = this.maxHp;
    this.buriedFor += 16;
    this.vx = away * 0.25;
    this.wobble = 12;
    this.flash = 5;
    by.addToCombo(80);
    by.dealt += damage;
    by.gain(4, damage * 0.8);
    match.hitStop = move.hitStop;
    fx.sound(move.sound);
    fx.burst(x, y, 4);
    fx.impact("foam", x, y, 3);
    fx.stir(0.4);
  }

  private take(move: Move, by: Player, away: number, x: number, y: number, shot?: Shot) {
    const { match } = this;
    const { fx, random } = match;
    const striking = this.state === "attack" && this.frame <= this.attack!.hits[0][1];
    const armored =
      striking &&
      (this.attack!.armor || this.grit) &&
      (move.rank < 2 || (this.grit && this.foe.kind === "bronze")) &&
      move.rank < 4;
    const stunned = ["hit", "air", "dizzy", "guardhit", "buried"].includes(this.state);
    if (!stunned && move.rank < 4) by.combo = 0;
    if (move.rank === 4 && by.comboTimer <= 0) by.combo = 0;
    by.addToCombo(70);

    const damage = Math.max(
      1,
      Math.round(
        move.damage * Math.max(0.5, 1 - 0.07 * Math.max(0, by.combo - 3)) * (armored ? 0.6 : 1),
      ),
    );
    this.hp = Math.max(0, this.hp - damage);
    by.dealt += damage;
    if (match.practice && this.hp <= 0) this.hp = this.maxHp;
    const { power } = by;
    if (move.rank < 4) by.gain(4, damage * 0.8);
    if (power < 100 && by.power >= 100) fx.sound("full");

    const big = move.rank > 1 || move.air;
    match.hitStop = move.hitStop;
    this.flash = 5;
    fx.sound(move.sound);
    if (!move.usesGear && random.next() < 0.5) fx.sound("clank");
    fx.burst(x, y, big ? 8 : 4, big);
    fx.splinters(x, y, move.rank > 1 ? 4 : 1);
    if (move.effect) fx.impact(move.effect, x, y, big ? 9 : 4, shot?.tint);
    fx.shake(move.rank > 1 ? 7 : move.air ? 6 : 2);
    fx.stir(big ? 1 : 0.4);

    if (this.hp <= 0) {
      this.attack = null;
      this.go("air");
      this.vy = 2.3;
      this.vx = away * 1.3;
      this.y = Math.max(this.y, 0.001);
      match.robotOut();
      return;
    }
    if (armored) {
      // a shield or a pan still shoves him out of reach
      if (move.shoves) this.vx = away * move.push * 0.9;
      return;
    }

    let lift = move.lift ?? 0;
    let { push } = move;
    if (by.combo >= this.foe.comboLimit + this.level.comboLimit && move.rank < 4) {
      lift = Math.max(lift, 1.7);
      push = Math.max(2.0, push);
    }
    if (this.state === "air" && ++this.juggled >= 2) this.safeFor = 70;
    this.plan = null;
    this.stepping = null;
    this.attack = null;
    const heavySet = this.foe.kind === "bronze";
    if (lift || this.y > 0.02) {
      this.go("air");
      this.vy = lift || 1.4;
      this.y = Math.max(this.y, 0.001);
      this.vx = away * push * (heavySet ? 0.7 : 1);
    } else {
      this.go("hit");
      this.stun = Math.max(10, move.stun - by.combo);
      this.hitHigh = move.height[0] > 0.3;
      this.vx = away * push * (1 + 0.1 * by.combo) * (heavySet ? 0.75 : 1);
    }
  }

  /* ---------------- in the water ---------------- */

  float(x: number, y: number, lifted: boolean) {
    this.x = x;
    this.y = y;
    if (!lifted) return;
    if (this.state === "air") this.frame++;
    else {
      this.attack = this.plan = this.stepping = null;
      this.vx = this.vy = this.juggled = 0;
      this.go("air");
    }
  }

  drain(step: number, by: Player) {
    const lost = drainAt(step, this.maxHp * TRANCE_SHARE);
    this.hp = Math.max(0, this.hp - lost);
    by.dealt += lost;
    if (this.match.practice && this.hp <= 0) this.hp = this.maxHp;
  }

  drop(by: Player) {
    this.vx = by.facing * 0.5;
    this.vy = 0;
    if (this.out) this.match.robotOut();
  }
}
