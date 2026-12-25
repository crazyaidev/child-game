import type { Move } from "../data/moves";
import { lerp } from "../math";
import type { Action, Button, FighterId, LevelIndex, Range, Triple } from "../types";
import { bitsFor, swapTo, type InputBits } from "./input";
import type { Match } from "./match";
import type { Player } from "./player";
import { Random } from "./random";

/** How well the computer plays. Chances run from 0 to 1. */
interface Skill {
  /** Steps until it notices what you do. */
  reaction: number;
  /** Shortest and longest pause between two ideas, in steps. */
  pause: Range;
  /** Chance of guarding a hit it has seen coming, and of guarding it at the right height. */
  guard: number;
  reads: number;
  /** Chance of hitting somebody out of the air. */
  antiAir: number;
  /** Chance of striking back when a big attack has missed. */
  punish: number;
  /** Chance of going on with a combo that has landed. */
  followUp: number;
  /** Chance of getting out of a throw. */
  escape: number;
}

const SKILLS: readonly Skill[] = [
  {
    reaction: 24,
    pause: [34, 72],
    guard: 0.3,
    reads: 0.55,
    antiAir: 0.1,
    punish: 0.12,
    followUp: 0.25,
    escape: 0.1,
  },
  {
    reaction: 17,
    pause: [18, 44],
    guard: 0.55,
    reads: 0.72,
    antiAir: 0.35,
    punish: 0.4,
    followUp: 0.55,
    escape: 0.3,
  },
  {
    reaction: 12,
    pause: [10, 28],
    guard: 0.74,
    reads: 0.86,
    antiAir: 0.6,
    punish: 0.65,
    followUp: 0.8,
    escape: 0.55,
  },
  {
    reaction: 8,
    pause: [5, 18],
    guard: 0.88,
    reads: 0.95,
    antiAir: 0.8,
    punish: 0.88,
    followUp: 0.95,
    escape: 0.75,
  },
];

/** What a style makes of the same buttons. */
interface Temper {
  /** The distance it likes, in metres from middle to middle. */
  likes: number;
  /** How often it goes in, jumps, throws, and waits for the other to begin, compared with the average. */
  presses: number;
  jumps: number;
  throws: number;
  waits: number;
  /** How long it takes a breath between two ideas, compared with the average. */
  rests: number;
  /** How much it likes each of its special moves. */
  specials: Triple;
  /** The special move that answers an attack, and the one that answers a jump. */
  counters?: 1 | 2 | 3;
  shootsDown?: 1 | 2 | 3;
}

const AVERAGE: Temper = {
  likes: 0.72,
  presses: 1,
  jumps: 1,
  throws: 1,
  waits: 1,
  rests: 1,
  specials: [1, 1, 1],
};
const TEMPERS: Partial<Record<FighterId, Partial<Temper>>> = {
  zhang: { likes: 0.8, presses: 0.6, jumps: 0.3, waits: 1.9, specials: [1.2, 0.8, 0], counters: 3 },
  yim: { likes: 0.5, presses: 1.7, jumps: 0.5, rests: 0.52, specials: [1.6, 1.1, 1.1] },
  wusong: { likes: 0.82, presses: 1.1, specials: [1, 1.4, 0.7], counters: 1, shootsDown: 3 },
  yanqing: { likes: 0.52, presses: 1.4, jumps: 0.6, throws: 2.6, specials: [1.8, 1, 1.4] },
  hung: { likes: 0.68, presses: 1.1, jumps: 0.4, specials: [1.5, 0.9, 0.8] },
  fong: { likes: 0.85, presses: 1.4, jumps: 1.6, specials: [1.2, 1.5, 0.3], shootsDown: 3 },
  fang: { likes: 1.2, presses: 0.7, jumps: 0.9, waits: 1.3, specials: [1.4, 0.9, 1.5] },
  wanglang: { likes: 0.7, presses: 1.4, specials: [1.3, 1.3, 1] },
};

/** Some steps with the same keys held down. The press comes with the first of them. */
interface Beat {
  steps: number;
  held: readonly Action[];
  press?: Action;
}

/** What it remembers of the other one, a few steps late. */
interface Glimpse {
  state: Player["state"];
  move: Move | null;
  attack: number;
  frame: number;
  hits: number;
  y: number;
}

const FREE: readonly Player["state"][] = ["stance", "walk", "duck", "guard"];
const DOWN: readonly Player["state"][] = ["knock", "getup", "sit", "held"];
/** The longest reaction, in steps. */
const MEMORY = 26;

/**
 * Plays one side of a match in place of a person. It sees the other one a little late, and all it can do is press the
 * same buttons.
 */
export class Rival {
  private readonly random: Random;
  private readonly temper: Temper;
  private readonly seen: Glimpse[] = [];
  private script: Beat[] = [];
  private pause = 30;
  /** Steps it still holds its guard, and whether low. */
  private guardFor = 0;
  private guardLow = false;
  /** What it has already made up its mind about: an attack, a jump, a miss, a hit of its own, a hold. */
  private answered = -1;
  private jumpSeen = false;
  private punished = -1;
  private followed = -1;
  private holdSeen = false;

  /** @param index the player it plays */
  constructor(
    private readonly match: Match,
    private readonly index: number,
    readonly level: LevelIndex,
    seed?: number,
  ) {
    this.random = new Random(seed);
    this.temper = { ...AVERAGE, ...TEMPERS[this.me.fighterId] };
  }

  private get me() {
    return this.match.players[this.index];
  }

  private get foe() {
    return this.match.players[1 - this.index];
  }

  private get skill() {
    return SKILLS[this.level];
  }

  private get gap() {
    return Math.abs(this.foe.x - this.me.x);
  }

  private get ahead(): Action {
    return this.foe.x > this.me.x ? "right" : "left";
  }

  private get back(): Action {
    return this.foe.x > this.me.x ? "left" : "right";
  }

  private chance(share: number) {
    return this.random.next() < share;
  }

  private rest() {
    const [shortest, longest] = this.skill.pause;
    this.pause = lerp(shortest, longest, this.random.next()) * this.temper.rests;
  }

  /** What it presses in this step. */
  next(): InputBits {
    const { match, me } = this;
    this.look();
    if (match.phase !== "fight") {
      this.script = [];
      return this.chooseGear();
    }
    if (me.state === "held") return this.breakFree();
    this.holdSeen = false;
    if (me.state === "hit" || me.state === "guardhit" || DOWN.includes(me.state)) {
      this.script = [];
      this.pause = Math.min(this.pause, 8);
      return this.keepGuard(true);
    }
    if (me.state === "attack") this.goOn();
    if (this.script.length) return this.play();
    if (me.state === "attack") return 0;
    if (me.state === "air") return 0;

    if (this.answerAttack() || this.answerJump() || this.punishMiss()) return this.play();
    if (this.guardFor > 0) return this.keepGuard(false);
    if (--this.pause > 0) return this.drift();
    this.haveIdea();
    return this.script.length ? this.play() : this.drift();
  }

  /** Before a padded bout it takes something out of the bag, now this and now that. */
  private chooseGear(): InputBits {
    const { match, me } = this;
    if (!match.padded || match.phase !== "intro" || match.phaseFrame !== 90) return 0;
    return swapTo(Math.floor(this.random.next() * me.bag.length * 0.999));
  }

  /** Remembers how the other one stands now, and looks at how he stood a moment ago. */
  private look() {
    const { state, move, attackCount: attack, frame, hitsLanded: hits, y } = this.foe;
    this.seen.push({ state, move, attack, frame, hits, y });
    if (this.seen.length > MEMORY) this.seen.shift();
  }

  private get glimpse(): Glimpse {
    const { seen } = this;
    return seen[Math.max(0, seen.length - 1 - this.skill.reaction)];
  }

  /* ---------------- pressing ---------------- */

  private play(): InputBits {
    const [beat] = this.script;
    const press = beat.press ? [beat.press] : [];
    beat.press = undefined;
    if (--beat.steps <= 0) this.script.shift();
    return bitsFor(beat.held, press);
  }

  private act(...beats: Beat[]) {
    this.script = beats;
    this.rest();
  }

  private press(press: Action, ...held: Action[]) {
    this.act({ steps: 3, held, press });
  }

  private special(which: number) {
    if (which === 1) this.press("special");
    else if (which === 2) this.press("special", this.ahead);
    else this.press("special", "down");
  }

  /** @param blind it has just been hit, and guards whatever comes next */
  private keepGuard(blind: boolean): InputBits {
    if (!blind) this.guardFor--;
    else if (this.me.state === "hit" && this.level < 2) return 0;
    const { move, state } = this.foe;
    if (state === "attack" && move && this.random.next() < 0.3) {
      this.guardLow = this.chance(this.skill.reads) ? !!move.low : !move.low;
    }
    return bitsFor(this.guardLow ? [this.back, "down"] : [this.back]);
  }

  /** In somebody's hands: it may grab back in time. */
  private breakFree(): InputBits {
    this.script = [];
    if (this.holdSeen || this.me.frame < 3) return 0;
    this.holdSeen = true;
    return this.chance(this.skill.escape) ? bitsFor([], ["throw"]) : 0;
  }

  /* ---------------- answering ---------------- */

  /** Guards against an attack, once for each attack, or strikes into it. */
  private answerAttack() {
    const { glimpse, me, foe, match, temper, skill } = this;
    const { state, move, attack } = glimpse;
    const shot = match.shots.list.some(
      (one) =>
        one.owner !== me.index &&
        Math.abs(one.x - me.x) < 0.75 &&
        (me.x - one.x) * one.direction > 0,
    );
    if (shot && this.guardFor <= 0 && this.chance(skill.guard * 0.25)) {
      this.guardLow = false;
      this.guardFor = 26;
      return false;
    }
    if (state !== "attack" || !move || attack === this.answered) return false;
    if (foe.attackCount !== attack || !foe.menaces(me.x)) return false;
    this.answered = attack;
    if (move.grab) {
      // nobody guards against a throw: he hops back, or grabs first
      if (this.chance(skill.guard * 0.6)) this.act({ steps: 4, held: [this.back, "up"] });
      return this.script.length > 0;
    }
    if (temper.counters && this.chance(0.3 + 0.12 * this.level) && !move.low) {
      this.special(temper.counters);
      return true;
    }
    if (!this.chance(skill.guard)) return false;
    this.guardLow = this.chance(skill.reads) ? !!move.low : !!move.overhead;
    this.guardFor = 14 + Math.max(0, move.active[1] - foe.frame);
    return false;
  }

  /** Hits somebody who comes in from above. */
  private answerJump() {
    const { glimpse, gap, temper, skill } = this;
    const above = glimpse.state === "air" && glimpse.y > 0.12;
    if (!above) {
      if (glimpse.state !== "air") this.jumpSeen = false;
      return false;
    }
    if (this.jumpSeen || gap > 0.95) return false;
    this.jumpSeen = true;
    if (!this.chance(skill.antiAir)) return false;
    if (temper.shootsDown && this.chance(0.65)) this.special(temper.shootsDown);
    else this.press("heavyPunch", "down");
    return true;
  }

  /** Strikes back when something big has gone past it. */
  private punishMiss() {
    const { glimpse, foe, me, skill } = this;
    const { state, move, attack, hits } = glimpse;
    if (state !== "attack" || !move || move.rank < 2 || hits || attack === this.punished)
      return false;
    if (foe.attackCount !== attack || foe.frame <= move.active[1] + 1) return false;
    this.punished = attack;
    if (!this.chance(skill.punish)) return false;
    if (me.power >= 100 && this.reaches(this.moveOf("super"), 0.05)) this.press("super");
    else if (this.reaches(this.moveOf("heavyPunch"))) this.press("heavyPunch");
    else if (this.reaches(this.moveOf("special1"))) this.special(1);
    else if (this.reaches(this.moveOf("special2"))) this.special(2);
    else return false;
    return true;
  }

  /** A hit has landed: something bigger may follow. */
  private goOn() {
    const { me, match, skill, temper } = this;
    const move = me.move!;
    const key = me.attackCount * 8 + Math.min(7, me.hitsLanded);
    if (!me.hitsLanded || me.holding || this.followed === key || move.rank > 3) return;
    if (move.beats && me.hitsLanded < move.beats.length) return;
    this.followed = key;
    if (!this.chance(skill.followUp) || match.padded) return;
    const guarded = this.foe.state === "guardhit";
    if (me.power >= 100 && !guarded && this.chance(0.35 + 0.15 * this.level)) {
      this.press("super");
      return;
    }
    if (move.next.lightPunch && this.chance(guarded ? 0.45 : 0.75)) {
      this.act({ steps: 5, held: move.crouch ? ["down"] : [], press: "lightPunch" });
      return;
    }
    if (move.rank > 2) return;
    const [first, second, third] = temper.specials;
    const pick = this.weigh([
      [first, 1],
      [second, 2],
      [temper.counters === 3 ? 0 : third, 3],
    ]);
    if (move.rank === 1 && this.chance(0.4)) this.press("heavyPunch");
    else if (pick) this.special(pick);
  }

  /* ---------------- ideas ---------------- */

  /** Keeps the distance it likes, with small steps. */
  private drift(): InputBits {
    const { gap, temper, match } = this;
    if (DOWN.includes(this.foe.state)) return gap < 0.8 ? bitsFor([this.back]) : 0;
    const sway = 0.12 * Math.sin(match.phaseFrame * 0.035 + this.index * 2);
    const likes = (match.padded ? 0.75 : temper.likes) + sway;
    if (gap > likes + 0.14) return bitsFor([this.ahead]);
    if (gap < likes - 0.2) return bitsFor([this.back]);
    return 0;
  }

  private weigh<T>(options: readonly (readonly [weight: number, value: T])[]): T | null {
    let draw = this.random.next() * options.reduce((sum, [weight]) => sum + weight, 0);
    for (const [weight, value] of options) {
      draw -= weight;
      if (weight > 0 && draw <= 0) return value;
    }
    return null;
  }

  private moveOf(wish: Button | "special1" | "special2" | "special3" | "super", ducks = false) {
    const { skills } = this.me.fighter;
    if (wish === "super") return skills.moves[skills.super];
    if (wish.startsWith("special")) {
      return skills.moves[skills.specials[Number(wish.at(-1)) - 1].move];
    }
    return skills.moves[skills[ducks ? "duck" : "stand"][wish as Button]];
  }

  /** Whether a move would touch the other one from here. */
  private reaches(move: Move, spare = 0) {
    const { gap, foe, me } = this;
    if (move.shot) return gap > 0.7;
    if (move.grab) return gap < move.grab.range + (move.lunge?.[2] ?? 0) - 0.04;
    const run = (move.lunge?.[2] ?? 0) * 0.8 + (move.takeoff ? 0.55 : 0);
    const over = move.height[0] > foe.y + foe.height && !move.air;
    return !over && gap < me.reachOf(move) + run + foe.halfWidth - 0.03 - spare;
  }

  /** Weighs everything it could do from here, and draws one. */
  private haveIdea() {
    const { gap, foe, me, match, temper } = this;
    this.rest();
    if (!FREE.includes(me.state) || DOWN.includes(foe.state)) return;
    const guards = foe.state === "guard" || foe.state === "guardhit";
    const go = temper.presses;
    const ideas: [weight: number, idea: () => void][] = [
      [gap > temper.likes + 0.35 ? 0.9 * go : 0.1, () => this.dashIn()],
      [
        0.5 * temper.waits,
        () => {
          this.guardLow = this.chance(0.4);
          this.guardFor = 14 + this.random.next() * 16;
        },
      ],
      [
        gap > 0.6 && gap < 1.5 ? 0.42 * temper.jumps : 0.04,
        () => this.jumpIn(this.chance(0.5) ? "heavyKick" : "heavyPunch"),
      ],
    ];
    const add = (weight: number, move: Move, idea: () => void) => {
      if (this.reaches(move)) ideas.push([weight, idea]);
    };
    if (match.padded) {
      ideas.push([
        gap < 0.8 ? 3 * go : 0.4,
        () => this.press(this.chance(0.6) ? "lightPunch" : "heavyPunch"),
      ]);
      ideas.push([0.7, () => this.special(1 + Math.floor(this.random.next() * 2.99))]);
    } else {
      add(1.9 * go, this.moveOf("lightPunch"), () => this.press("lightPunch"));
      add(1.1 * go, this.moveOf("lightKick"), () => this.press("lightKick"));
      add(guards ? 0.4 : 0.8 * go, this.moveOf("heavyPunch"), () => this.press("heavyPunch"));
      add(guards ? 0.4 : 0.8 * go, this.moveOf("heavyKick"), () => this.press("heavyKick"));
      add(guards ? 1.4 : 0.8, this.moveOf("lightKick", true), () =>
        this.press("lightKick", "down"),
      );
      add(guards ? 1.2 : 0.6, this.moveOf("heavyKick", true), () =>
        this.press("heavyKick", "down"),
      );
      add((guards ? 2.2 : 0.7) * temper.throws, me.fighter.skills.moves.throw, () =>
        this.press("throw"),
      );
      for (const which of [1, 2, 3] as const) {
        if (temper.counters === which) continue;
        const move = this.moveOf(`special${which}`);
        const beats = guards && (move.breaksGuard || move.grab || move.overhead || move.low);
        add(0.34 * temper.specials[which - 1] * (beats ? 2 : guards ? 0.5 : 1), move, () =>
          this.special(which),
        );
      }
      if (me.power >= 100) {
        add(guards ? 0.1 : 0.5 + 0.3 * this.level, this.moveOf("super"), () => this.press("super"));
      }
    }
    this.weigh(ideas)?.();
  }

  private dashIn() {
    const { ahead } = this;
    this.act({ steps: 3, held: [ahead] }, { steps: 3, held: [] }, { steps: 8, held: [ahead] });
  }

  /** Jumps at the other one, and strikes on the way down. */
  private jumpIn(button: Button) {
    const { ahead } = this;
    this.act(
      { steps: 6, held: [ahead, "up"] },
      { steps: 15 + this.random.next() * 8, held: [ahead] },
      { steps: 4, held: [ahead], press: button },
    );
  }
}
