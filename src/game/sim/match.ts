import { FOES } from "../data/foes";
import { SOFT_TOYS } from "../data/gear";
import { LEVELS } from "../data/levels";
import { clamp, FRAME, MAT_EDGE } from "../math";
import type { Facing, FighterId, GearId, LevelIndex, Mode, Phase } from "../types";
import { NO_EFFECTS, type Effects } from "./effects";
import { Habits } from "./habits";
import type { InputBits } from "./input";
import { Player, type Hand } from "./player";
import { Random } from "./random";
import { Robot } from "./robot";
import { Shots } from "./shots";
import { hash, loadState, saveState, type State } from "./state";
import type { Target } from "./target";

/** The wave that Big Clunk sends along the floor. */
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

/** The most two may be apart, in metres. */
export const APART = 2.05;
/** How far two friends stand apart after a round, in metres. */
const ELBOW_ROOM = 0.62;
/** An online round starts this many steps early, while the card with both names is up. */
export const CARD_STEPS = 140;
/** How long a round against a friend may take, in steps. */
const ROUND_STEPS = 60 * 60;
export const ROUNDS_TO_WIN = 2;
/** Steps an online result stays on the mat before the match goes on. */
export const RESULT_STEPS = 210;
/** Steps a player sits out when his partner is still up. */
const REST_STEPS = 60 * 7;
/** Against two, a robot can take more. */
const TEAM_STRENGTH = 1.7;

export interface MatchOptions {
  mode: Mode;
  fighters: readonly FighterId[];
  level: LevelIndex;
  random?: Random;
  effects?: Effects;
  /** No slow motion at the end of a round, for people who asked for less movement. */
  calm?: boolean;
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
  /** Steps fought, over all rounds. */
  steps = 0;
  /** The most that a player and a robot may be apart. An upright screen shows less. */
  apart = APART;

  /** Rounds that each player has won against the other. */
  wins = [0, 0];
  /** Steps left in a round against each other. */
  timeLeft = ROUND_STEPS;
  /** Who won the last round, when two play each other. `null` is a draw. */
  roundWinner: number | null = null;
  /** What each player brings to a match of two. */
  private bags: readonly Hand[][] = [];
  private readonly calm: boolean;

  constructor({ mode, fighters, level, random, effects, calm }: MatchOptions) {
    this.mode = mode;
    this.level = this.payLevel = level;
    this.random = random ?? new Random();
    this.fx = effects ?? NO_EFFECTS;
    this.calm = calm ?? false;
    this.players = fighters.map((id, i) => new Player(this, i, id));
  }

  /** Two friends only hit each other with something soft. */
  get toysOnly() {
    return this.mode === "versus";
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
    this.timeLeft = ROUND_STEPS;
    this.clearMat();
    this.habits.forget();

    if (this.mode === "versus") this.robot = null;
    else {
      this.robot = new Robot(this, FOES[round]);
      this.robot.x = this.robot.previousX = 0.62;
    }
    const marks = { solo: [-0.62], team: [-0.62, -0.98], versus: [-0.62, 0.62] }[this.mode];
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
    this.bags = this.toysOnly ? this.players.map(() => [...SOFT_TOYS]) : bags;
    this.wins = [...(from.wins ?? [0, 0])];
    this.steps = 0;
    for (const player of this.players) player.honey = player.bestCombo = player.dealt = 0;
    this.nextRound(from.round ?? 0);
  }

  private nextRound(round: number) {
    this.setUp(round, this.bags);
    this.setPhase("intro", -CARD_STEPS);
  }

  robotOut() {
    this.finish(true);
  }

  playerOut(player: Player) {
    if (this.phase !== "fight") return;
    if (this.mode === "versus") this.finishRound(1 - player.index);
    else if (this.players.every(({ out }) => out)) this.finish(false);
    else {
      player.backIn = REST_STEPS;
      this.fx.sound("lose");
    }
  }

  /** One side has no wind left: the robot, or everybody who fights him. */
  private finish(won: boolean) {
    if (this.phase !== "fight") return;
    this.setPhase(won ? "ko" : "lost");
    for (const player of this.players) player.backIn = 0;
    this.pauseForEffect();
    this.fx.announce(won ? "Wound down!" : "Out of puff!", won ? "won" : "lost", 110);
    this.fx.sound(won ? "down" : "lose");
    if (won) this.fx.cheer(1);
    this.waves = [];
  }

  /** The end of a round against each other. */
  private finishRound(winner: number | null) {
    this.setPhase("point");
    this.pauseForEffect();
    this.roundWinner = winner;
    if (winner !== null) this.wins[winner]++;
    this.fx.sound(winner === null ? "bell" : "win");
    this.fx.cheer(1);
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
    if (this.hitStop > 0) {
      this.hitStop--;
      this.standStill();
      return false;
    }
    for (const player of players) player.coolDown();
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
        if (this.practice) players[0].gainHoney(0.5);
        if (this.mode === "versus" && --this.timeLeft <= 0) {
          const [a, b] = players;
          this.finishRound(a.hp === b.hp ? null : a.hp > b.hp ? 0 : 1);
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
          // it was only a toy fight: in the end they both cheer
          for (const player of players) player.go("win");
        }
    }
  }

  private stepIntro() {
    const { phaseFrame: frame, players, robot, fx } = this;
    const alone = this.mode === "solo";
    if (!alone && frame === 0) {
      // friends bow once, not before every round
      if (this.mode === "versus" && this.round > 0) this.phaseFrame = 70;
      else for (const player of players) player.go("bow");
      return;
    }
    const { asked } = players[0].input;
    const impatient = alone && (asked.punch > 0 || asked.kick > 0);
    if (frame === 78) fx.announce("Ready?", "go", 36);
    if (frame !== 118 && !(impatient && frame > 20)) return;
    this.setPhase("fight");
    for (const player of players) if (player.state === "bow") player.go("stance");
    if (robot) robot.wait = 50;
    fx.announce("Fight!", "go", 42);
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
        const solid = !["air", "down", "bubble"].includes(robot.state) && robot.y < 0.45;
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
      body.x = clamp(body.x, -MAT_EDGE, MAT_EDGE);
    }
  }

  private separatePlayers(a: Player, b: Player) {
    if (this.phase === "point" || this.phase === "over") this.makeRoom(a, b);
    const needed = a.fighter.bodyWidth + b.fighter.bodyWidth;
    const apart = b.x - a.x;
    const level = Math.abs(a.y - b.y) < 0.45;
    const lying = [a, b].some(({ state }) => ["knock", "getup", "sit", "bubble"].includes(state));
    if (level && !lying && Math.abs(apart) < needed) {
      const overlap = (needed - Math.abs(apart)) * (Math.sign(apart) || 1);
      a.x -= overlap / 2;
      b.x += overlap / 2;
    }
    limitGap(a, b, APART);
  }

  /** After a round they step away from each other, so nobody cheers on top of somebody who sits. */
  private makeRoom(a: Player, b: Player) {
    const apart = b.x - a.x;
    const missing = ELBOW_ROOM - Math.abs(apart);
    if (missing <= 0) return;
    const step = Math.min(missing, 0.012) * (Math.sign(apart) || 1);
    // whoever stands at the edge of the mat stays there, and the other one moves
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
      if (wave.age > 58 || Math.abs(wave.x) > MAT_EDGE + 0.35) waves.splice(i, 1);
    }
  }

  /* ---------------- going back in time ---------------- */

  save(): MatchState {
    return {
      own: saveState(this, OWN),
      players: this.players.map((player) => player.save()),
      robot: this.robot && { foe: FOES.indexOf(this.robot.foe), state: this.robot.save() },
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
      if (this.robot?.foe !== FOES[robot.foe]) this.robot = new Robot(this, FOES[robot.foe]);
      this.robot!.load(robot.state);
    }
    loadState(this.shots, shots);
    loadState(this.habits, habits);
    this.random.seed = random;
  }

  /** A number that is the same in two browsers for as long as their matches are. */
  checksum() {
    const { x, y, vx, hp, state, frame } = this.robot ?? {};
    const parts: unknown[] = [this.phase, this.phaseFrame, this.random.seed];
    parts.push(x, y, vx, hp, state, frame);
    for (const p of this.players) parts.push(p.x, p.y, p.vx, p.vy, p.hp, p.honey, p.state, p.frame);
    for (const shot of this.shots.list) parts.push(shot.x, shot.y);
    return hash(parts.join());
  }
}

/** Saved on their own, or never changing. */
const OWN = ["mode", "players", "shots", "habits", "random", "fx", "robot", "calm", "bags"];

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
