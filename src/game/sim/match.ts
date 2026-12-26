import { FOES } from "../data/foes";
import { PADDED } from "../data/gear";
import { LEVELS } from "../data/levels";
import { clamp, FRAME, ARENA_EDGE } from "../math";
import type { SoundId } from "../sound";
import type { Facing, FighterId, GearId, LevelIndex, Mode, Phase } from "../types";
import { NO_EFFECTS, type Effects } from "./effects";
import { Habits } from "./habits";
import type { InputBits } from "./input";
import { Player, type Hand, type PlayerState } from "./player";
import { Random } from "./random";
import { Robot } from "./robot";
import { Shots } from "./shots";
import { hash, loadState, saveState, type State } from "./state";
import type { Target } from "./target";
import { marksFor, placesAt, TRANCE, type Trance } from "./trance";

/** The wave that the bronze guard sends along the floor. */
export interface FloorWave {
  x: number;
  direction: Facing;
  age: number;
  /** The players it has already tripped, by their place in the match. */
  hits: number[];
}

const WAVE = {
  damage: 11,
  stun: 24,
  push: 1.2,
  height: "low",
  knocksDown: true,
  heavy: true,
} as const;

/** The wooden men were first cut for somebody this tall, in metres. */
const BOY_THEN = 0.7;

/** The most two may be apart, in metres. */
export const APART = 2.7;
/** How far from the middle they begin, in metres. */
const MARK = 0.72;
/** How far two stand apart after a round, in metres. */
const ELBOW_ROOM = 0.8;
/** An online round starts this many steps early, while the card with both names is up. */
export const CARD_STEPS = 140;
/** The card opens this many steps before they salute. */
export const CARD_OPENS = 20;
/** It starts to close this many steps before the next round, so nobody sees them go back to their marks. */
export const CARD_CLOSES = 36;
/** Before the second and third round there is less to read. */
const BETWEEN_STEPS = 60;
/** The clock of a round between two players counts down from this. One count is a little less than a second. */
const ROUND_COUNTS = 99;
const COUNT_STEPS = 45;
export const ROUNDS_TO_WIN = 2;
/** Steps an online result stays on the mat before the match goes on. */
export const RESULT_STEPS = 210;
/** Steps a player sits out when his partner is still up. */
const REST_STEPS = 60 * 7;
/** Against two, a robot can take more. */
const TEAM_STRENGTH = 1.7;

/** What is heard in the water, and when. */
const CUES: Partial<Record<number, SoundId>> = {
  [TRANCE.marks + 26]: "blossom",
  [TRANCE.touch]: "drop",
  [TRANCE.strike]: "surge",
  [TRANCE.release]: "ebb",
};

/** Nobody bumps into somebody who is down, or in the air for some other reason than jumping. */
const PASSABLE: readonly PlayerState[] = ["held", "knock", "getup", "sit", "adrift"];

/** How a round between two players ended: with one of them down, one of them down and the other unhurt, or by the clock. */
export type Ending = "out" | "perfect" | "time";

export interface MatchOptions {
  mode: Mode;
  fighters: readonly FighterId[];
  level: LevelIndex;
  random?: Random;
  effects?: Effects;
  /** No slow motion at the end of a round, for people who asked for less movement. */
  calm?: boolean;
  /** Who knows the technique that is on no list, by their place in the match. */
  gifted?: readonly boolean[];
}

/**
 * A fight, and nothing but the fight: who stands where and who hits whom, sixty steps a second. It draws nothing and
 * plays no sound, and with the same seed and the same input it always goes the same way. That is what lets two
 * browsers play one match, each on its own.
 */
export class Match {
  readonly mode: Mode;
  readonly players: readonly Player[];
  readonly shots = new Shots(this);
  readonly habits = new Habits();
  readonly random: Random;
  fx: Effects;
  robot: Robot | null = null;
  waves: FloorWave[] = [];

  phase: Phase = "load";
  /** Steps since the phase began. */
  phaseFrame = 0;
  /** 0, 1 or 2. */
  round = 0;
  practice = false;
  level: LevelIndex;
  /** The easiest level of this round, which is the one it is paid by. */
  payLevel: LevelIndex;
  /** Steps that everything stands still after a hit. */
  hitStop = 0;
  /** Below 1 is slow motion. */
  slow = 1;
  /** The technique that is on no list. While it lasts, nobody else can do anything. */
  trance: Trance | null = null;
  /** Steps fought, over all rounds. */
  steps = 0;
  /** The most that two may be apart. An upright screen shows less. Two browsers have to agree on it. */
  apart = APART;

  /** Rounds that each player has won against the other. */
  wins = [0, 0];
  /** Steps left in a round against each other. */
  timeLeft = ROUND_COUNTS * COUNT_STEPS;
  /** Who won the last round, when two play each other. `null` is a draw. */
  roundWinner: number | null = null;
  /** How that round ended. */
  ending: Ending = "out";
  /** What each player brings to a match of two. */
  private bags: readonly Hand[][] = [];
  private readonly calm: boolean;
  private readonly gifted: readonly boolean[];

  constructor({ mode, fighters, level, random, effects, calm, gifted }: MatchOptions) {
    this.mode = mode;
    this.level = this.payLevel = level;
    this.random = random ?? new Random();
    this.fx = effects ?? NO_EFFECTS;
    this.calm = calm ?? false;
    this.gifted = gifted ?? [];
    this.players = fighters.map((id, i) => new Player(this, i, id));
  }

  /** Whoever meets the boy does it with padded practice gear. All others use their skills. */
  get padded() {
    return this.mode === "versus" && this.players.some(({ fighterId }) => fighterId === "kid");
  }

  /** The number on the clock. */
  get clock() {
    return Math.ceil(this.timeLeft / COUNT_STEPS);
  }

  /** How far from the middle of the mat anybody can go. */
  get edge() {
    return ARENA_EDGE;
  }

  atEdge(x: number, away: number) {
    return x * away > ARENA_EDGE - 0.02;
  }

  /** Against easy robots, a guard holds wherever a hit comes in. */
  get easyGuard() {
    return this.mode !== "versus" && (this.practice || this.level === 0);
  }

  /** Something may hit this player any moment now. */
  threatens(player: Player): boolean {
    const { x, index } = player;
    const near = this.shots.list.some(
      (shot) =>
        shot.owner !== index && (x - shot.x) * shot.direction > 0 && Math.abs(x - shot.x) < 0.8,
    );
    if (near && this.mode === "versus") return true;
    if (
      this.waves.some((wave) => (x - wave.x) * wave.direction > 0 && Math.abs(x - wave.x) < 0.7)
    ) {
      return true;
    }
    if (this.robot) return this.robot.menaces(x);
    const other = this.players[1 - index];
    return !!other && other.menaces(x);
  }

  get robotLevel() {
    return LEVELS[this.practice ? 0 : this.level];
  }

  get robotStrength() {
    return this.mode === "team" ? TEAM_STRENGTH : 1;
  }

  /** Whom a player hits out at. */
  opponentOf(player: Player): Target | null {
    return this.mode === "versus" ? this.players[1 - player.index] : this.robot;
  }

  knowsTrance(index: number) {
    return this.gifted[index] ?? false;
  }

  setLevel(level: LevelIndex) {
    this.level = level;
    if (this.practice || !["fight", "intro"].includes(this.phase)) return;
    this.robot?.setLevel();
    if (level < this.payLevel) this.payLevel = level;
  }

  setPhase(phase: Phase, phaseFrame = 0) {
    this.phase = phase;
    this.phaseFrame = phaseFrame;
  }

  /* ---------------- rounds ---------------- */

  /** Nothing in the air or on the floor. */
  clearMat() {
    this.waves = [];
    this.shots.clear();
    this.trance = null;
    this.hitStop = 0;
    this.slow = 1;
    for (const player of this.players) player.combo = 0;
  }

  /**
   * Everybody on their marks.
   *
   * @param bags what each player carries
   * @param trying gear the first player doesn't have to own, to try it out
   */
  setUp(
    round: number,
    bags: readonly Hand[][],
    { practice = false, trying }: { practice?: boolean; trying?: GearId } = {},
  ) {
    this.round = round;
    this.practice = practice;
    this.payLevel = this.level;
    this.timeLeft = ROUND_COUNTS * COUNT_STEPS;
    this.clearMat();
    this.habits.forget();

    if (this.mode === "versus") this.robot = null;
    else {
      this.robot = this.robotOf(round);
      this.robot.x = this.robot.previousX = MARK;
    }
    const marks = { solo: [-MARK], team: [-MARK, -MARK - 0.45], versus: [-MARK, MARK] }[this.mode];
    this.players.forEach((player, i) => {
      player.reset(marks[i], marks[i] < 0 ? 1 : -1);
      player.input.forget();
      const bag: Hand[] = [...bags[i]];
      if (trying && !bag.includes(trying)) bag.push(trying);
      player.pack(bag, trying);
    });
  }

  /**
   * Starts a match of two players, behind the card with both names on.
   *
   * @param from where to go on, when a match has to be started again in the middle
   */
  begin(bags: readonly Hand[][], from: Partial<Pick<Match, "round" | "wins">> = {}) {
    this.bags = bags;
    if (this.mode === "versus") {
      this.bags = this.players.map(() => (this.padded ? [...PADDED] : ["bare"]));
    }
    this.wins = [...(from.wins ?? [0, 0])];
    this.steps = 0;
    for (const player of this.players) player.power = player.bestCombo = player.dealt = 0;
    this.nextRound(from.round ?? 0, CARD_STEPS);
  }

  private nextRound(round: number, steps = BETWEEN_STEPS) {
    this.setUp(round, this.bags);
    this.setPhase("intro", -steps);
  }

  /** The wooden man of a round, cut to the size of whoever fights him. */
  private robotOf(place: number) {
    const tallest = Math.max(...this.players.map(({ fighter }) => fighter.tall[0]));
    return new Robot(this, place, tallest / BOY_THEN);
  }

  robotOut() {
    this.finish(true);
  }

  playerOut(index: number) {
    if (this.phase !== "fight") return;
    if (this.mode === "versus") this.finishRound(1 - index, "out");
    else if (this.players.every(({ out }) => out)) this.finish(false);
    else {
      this.players[index].backIn = REST_STEPS;
      this.fx.sound("lose");
    }
  }

  /** One side is beaten: the robot, or everybody who fights him. */
  private finish(won: boolean) {
    if (this.phase !== "fight") return;
    this.setPhase(won ? "ko" : "lost");
    for (const player of this.players) player.backIn = 0;
    this.pauseForEffect();
    this.fx.announce(won ? "Victory" : "Defeat", won ? "won" : "lost", 110);
    this.fx.sound(won ? "down" : "lose");
    if (won) this.fx.stir(1);
    this.waves = [];
  }

  /** The end of a round against each other. */
  private finishRound(winner: number | null, ending: Ending) {
    this.setPhase("point");
    this.pauseForEffect();
    this.roundWinner = winner;
    const unhurt = winner !== null && this.players[winner].hp === 100;
    this.ending = ending === "out" && unhurt ? "perfect" : ending;
    if (winner !== null) this.wins[winner]++;
    this.fx.sound(winner === null ? "bell" : "win");
    this.fx.stir(1);
  }

  private pauseForEffect() {
    this.slow = this.calm ? 1 : 0.32;
    this.hitStop = this.calm ? 6 : 16;
  }

  /** Who has won two rounds, once somebody has. */
  get champion() {
    const index = this.wins.findIndex((won) => won >= ROUNDS_TO_WIN);
    return index < 0 ? null : index;
  }

  /* ---------------- one step ---------------- */

  /**
   * One sixtieth of a second.
   *
   * @param inputs what each player holds and has pressed
   * @returns false while everything stands still after a hit
   */
  step(inputs: readonly InputBits[]) {
    const { players, robot } = this;
    this.phaseFrame++;
    players.forEach((player, i) => player.listen(inputs[i] ?? 0));
    if (this.trance) {
      this.stepTrance(this.trance);
      return false;
    }
    if (this.hitStop > 0) {
      this.hitStop--;
      this.standStill();
      return false;
    }
    for (const player of players) player.coolDown();
    if (this.beginTrance()) return false;
    // in turns, so neither of two players always strikes first
    if (this.mode === "versus" && this.phaseFrame % 2) {
      for (let i = players.length - 1; i >= 0; i--) players[i].update();
    } else for (const player of players) player.update();
    robot?.update();
    this.shots.step();
    this.keepApart();
    this.stepWaves();
    this.fx.moved();
    if (robot) robot.strides += (robot.vx * robot.facing * FRAME) / 0.24;
    for (const player of players) {
      if (player.state !== "walk") continue;
      player.strides += (player.vx * player.facing * FRAME) / player.fighter.stride;
    }
    if (this.phase === "fight") this.steps++;
    this.habits.cool();
    this.stepPhase();
    return true;
  }

  /** Somebody who knows how makes everything stand still. Returns whether he does. */
  private beginTrance() {
    if (this.phase !== "fight") return false;
    const by = this.players.find((player) => player.input.wantsTrance && player.canEntrance);
    const other = by && this.opponentOf(by);
    if (!other || other.out) return false;
    const { x: from } = by;
    const { x: otherFrom, y: height } = other;
    const facing = (Math.sign(otherFrom - from) || by.facing) as Facing;
    const marks = marksFor(from, otherFrom, facing, this);
    // nothing may fly about in there
    this.waves = [];
    this.shots.clear();
    by.entrance(facing);
    this.trance = { by: by.index, step: 0, facing, from, otherFrom, height, ...marks };
    this.standStill();
    this.fx.sound("dusk");
    return true;
  }

  private stepTrance(trance: Trance) {
    const { players, padded, fx } = this;
    const by = players[trance.by];
    const other = this.opponentOf(by)!;
    const step = ++trance.step;
    this.standStill();
    const { x, otherX, otherY } = placesAt(trance, padded);
    by.x = x;
    by.frame = step;
    other.float(otherX, otherY, step >= TRANCE.strike);
    other.drain(step, by);
    const cue = CUES[step];
    if (cue) fx.sound(cue);
    if (step === TRANCE.strike) fx.shake(8);
    if (step === TRANCE.release) {
      this.trance = null;
      fx.stir(1);
      // nobody wants what he pressed so long ago
      for (const player of players) player.input.forget();
      other.drop(by, padded);
    }
    fx.moved();
  }

  /** So nothing is drawn between two places. */
  private standStill() {
    for (const thing of [...this.players, this.robot, ...this.shots.list]) {
      if (!thing) continue;
      thing.previousX = thing.x;
      thing.previousY = thing.y;
    }
  }

  private stepPhase() {
    const { phaseFrame: frame, players, robot } = this;
    switch (this.phase) {
      case "intro":
        this.stepIntro();
        break;
      case "fight":
        // there is always a super move ready in practice
        if (this.practice) players[0].gain(0.5);
        if (this.mode === "versus" && --this.timeLeft <= 0) {
          const [a, b] = players;
          this.finishRound(a.hp === b.hp ? null : a.hp > b.hp ? 0 : 1, "time");
        }
        break;
      case "ko":
        if (frame === 24) this.slow = 1;
        if (frame === 62) for (const player of players) player.go("win");
        if (this.mode === "team" && frame === RESULT_STEPS) {
          if (this.round < FOES.length - 1) this.nextRound(this.round + 1);
          else this.setPhase("over");
        }
        break;
      case "lost":
        if (frame === 20) this.slow = 1;
        if (frame === 70) robot?.go("win");
        if (this.mode === "team" && frame === RESULT_STEPS) this.setPhase("over");
        break;
      case "point":
        if (frame === 24) this.slow = 1;
        if (frame === 62 && this.roundWinner !== null) players[this.roundWinner].go("win");
        if (frame !== RESULT_STEPS) break;
        if (this.champion === null) this.nextRound(this.round + 1);
        else {
          this.setPhase("over");
          // after a padded bout they both cheer
          if (this.padded) for (const player of players) player.go("win");
        }
    }
  }

  private stepIntro() {
    const { phaseFrame: frame, players, robot, fx } = this;
    const alone = this.mode === "solo";
    if (!alone && frame === 0) {
      // they salute once, not before every round
      if (this.mode === "versus" && this.round > 0) this.phaseFrame = 70;
      else for (const player of players) player.go("bow");
      return;
    }
    const impatient = alone && !!players[0].input.wish;
    if (frame === 78) {
      fx.announce(`Round ${this.round + 1}`, "go", 36);
    }
    if (frame !== 118 && !(impatient && frame > 20)) return;
    this.setPhase("fight");
    for (const player of players) if (player.state === "bow") player.go("stance");
    if (robot) robot.wait = 50;
    fx.announce("Fight", "go", 42);
    fx.sound("bell");
  }

  /** Keeps them out of each other, on the mat, and close enough for the camera. */
  private keepApart() {
    const { players, robot, mode } = this;
    if (mode === "versus") this.separatePlayers(players[0], players[1]);
    if (robot && robot.state !== "off") {
      for (const player of players) {
        const needed = player.fighter.bodyWidth + robot.halfWidth;
        const apart = robot.x - player.x;
        const jumpsOver = player.y > robot.y + robot.height - 0.16;
        const solid = !["air", "down", "buried"].includes(robot.state) && robot.y < 0.45;
        if (solid && !jumpsOver && Math.abs(apart) < needed) {
          const overlap = (needed - Math.abs(apart)) * (Math.sign(apart) || player.facing);
          const robotMoves = robot.state === "attack" && robot.attack!.heavy ? 0.15 : 0.5;
          player.x -= overlap * (1 - robotMoves);
          robot.x += overlap * robotMoves;
        }
        if (mode === "solo") limitGap(player, robot, this.apart);
      }
    }
    for (const body of robot ? [...players, robot] : players) {
      body.x = clamp(body.x, -ARENA_EDGE, ARENA_EDGE);
    }
  }

  private separatePlayers(a: Player, b: Player) {
    if (this.phase === "point" || this.phase === "over") this.makeRoom(a, b);
    const needed = a.fighter.bodyWidth + b.fighter.bodyWidth;
    const apart = b.x - a.x;
    const level = Math.abs(a.y - b.y) < 0.4;
    const lying = [a, b].some(({ state }) => PASSABLE.includes(state));
    if (level && !lying && Math.abs(apart) < needed) {
      const overlap = (needed - Math.abs(apart)) * (Math.sign(apart) || 1);
      a.x -= overlap / 2;
      b.x += overlap / 2;
    }
    limitGap(a, b, this.apart);
  }

  /** After a round they step away from each other, so nobody stands on top of somebody who lies there. */
  private makeRoom(a: Player, b: Player) {
    const apart = b.x - a.x;
    const missing = ELBOW_ROOM - Math.abs(apart);
    if (missing <= 0) return;
    const step = Math.min(missing, 0.012) * (Math.sign(apart) || 1);
    // whoever stands at the edge stays there, and the other one moves
    a.x -= step / 2;
    b.x += step / 2;
  }

  private stepWaves() {
    const { waves, players, fx } = this;
    for (let i = waves.length - 1; i >= 0; i--) {
      const wave = waves[i];
      wave.age++;
      wave.x += wave.direction * 1.75 * FRAME;
      if (wave.age % 4 === 0) {
        fx.emit("cloud", {
          x: wave.x,
          y: 0.04,
          z: 0.1,
          vy: 0.3,
          from: 0.06,
          to: 0.14,
          life: 16,
          tint: "#ffe7b0",
        });
      }
      for (const player of players) {
        if (wave.hits.includes(player.index)) continue;
        if (Math.abs(wave.x - player.x) >= 0.14 || player.y >= 0.11) continue;
        wave.hits.push(player.index);
        player.hurt(WAVE, { x: wave.x - wave.direction * 0.3, vx: 0 }, true);
      }
      if (wave.age > 58 || Math.abs(wave.x) > ARENA_EDGE + 0.35) waves.splice(i, 1);
    }
  }

  /* ---------------- going back in time ---------------- */

  save(): MatchState {
    return {
      own: saveState(this, OWN),
      players: this.players.map((player) => player.save()),
      robot: this.robot && { foe: this.robot.place, state: this.robot.save() },
      shots: saveState(this.shots, ["match"]),
      habits: saveState(this.habits, []),
      random: this.random.seed,
    };
  }

  load({ own, players, robot, shots, habits, random }: MatchState) {
    loadState(this, own);
    this.players.forEach((player, i) => player.load(players[i]));
    if (!robot) this.robot = null;
    else {
      if (this.robot?.place !== robot.foe) this.robot = this.robotOf(robot.foe);
      this.robot!.load(robot.state);
    }
    loadState(this.shots, shots);
    loadState(this.habits, habits);
    this.random.seed = random;
  }

  /** A number that is the same in two browsers for as long as their matches are. */
  checksum() {
    const { x, y, vx, hp, state, frame } = this.robot ?? {};
    const parts: unknown[] = [this.phase, this.phaseFrame, this.random.seed, this.trance?.step];
    parts.push(x, y, vx, hp, state, frame);
    for (const p of this.players) parts.push(p.x, p.y, p.vx, p.vy, p.hp, p.power, p.state, p.frame);
    for (const shot of this.shots.list) parts.push(shot.x, shot.y);
    return hash(parts.join());
  }
}

/** Saved on their own, or never changing. */
const OWN = [
  "mode",
  "players",
  "shots",
  "habits",
  "random",
  "fx",
  "robot",
  "calm",
  "bags",
  "gifted",
];

export interface MatchState {
  own: State;
  players: ReturnType<Player["save"]>[];
  robot: { foe: number; state: State } | null;
  shots: State;
  habits: State;
  random: number;
}

interface Body {
  x: number;
  vx: number;
}

/** When the second is too far from the first, whoever walks away is held back, or the other one comes along. */
function limitGap(first: Body, second: Body, most: number) {
  const gap = second.x - first.x;
  if (Math.abs(gap) <= most) return;
  const excess = (Math.abs(gap) - most) * Math.sign(gap);
  if (first.vx * gap < 0) first.x += excess;
  else second.x -= excess;
}
