import { clamp } from "../math";
import { justPressed, stillHeld, type InputBits } from "../sim/input";
import type { Match, MatchState } from "../sim/match";
import type { Phase } from "../types";
import type { StepPacket } from "./packets";
import type { SteadyEffects } from "./steady-effects";

/** How many steps the match may run ahead of the other player's input. After that it waits. */
export const MOST_GUESSES = 10;
/** A checksum for every second of the match. */
const CHECK_EVERY = 60;

/** Where the match was at a step that can't change any more. */
export interface Moment {
  phase: Phase;
  phaseFrame: number;
}

export interface RollbackOptions {
  match: Match;
  /** Your place in the match. */
  me: number;
  /** Steps between pressing a key and seeing it, on both screens. A few hide most of the way it has to travel. */
  delay: number;
  effects: Pick<SteadyEffects, "begin" | "goBackTo" | "settle">;
  /** Called once for every step, in order, as soon as both players' input for it is known. */
  onSettled?: (moment: Moment, step: number) => void;
  /** The two matches are no longer the same. */
  onMismatch?: () => void;
}

/**
 * Plays one match in two browsers. Only key presses travel between them, and each browser works out the fight itself.
 *
 * What the other player presses arrives a little late. Until it does, he is taken to hold the same keys as before,
 * which is nearly always right. When it wasn't, the match goes back to that step and plays again from there, all
 * within one picture. So your own fighter always answers at once, however far away your friend is.
 */
export class Rollback {
  readonly match: Match;
  /** The step that comes next. */
  now = 0;
  /** Steps that had to be played again, for the curious. */
  replayed = 0;

  private readonly me: number;
  private readonly options: RollbackOptions;
  delay: number;

  /** Both players' input for each step. */
  private readonly mine: InputBits[] = [];
  private readonly theirs: InputBits[] = [];
  /** What the other player was taken to press, for steps that came before his input. */
  private readonly guessed: InputBits[] = [];
  /** Presses that found no free step. */
  private leftOver = 0;

  /** The last step with input from the other player, and from all steps before it. */
  private heard = -1;
  /** The last step whose input he has from us. */
  private confirmed = -1;
  /** The first step that was played with a wrong guess. */
  private wrongFrom = Infinity;
  private settled = -1;

  /** The match before each of the last steps. */
  private readonly saved: MatchState[] = [];
  private readonly moments: Moment[] = [];
  private readonly sums = new Map<number, number>();
  private check = { step: -1, sum: 0 };
  private theirCheck = { step: -1, sum: 0 };

  /** How far we are ahead of what we hear, on average, and the same from his side. */
  private lead = 0;
  private theirLead = 0;
  private packets = 0;

  constructor(options: RollbackOptions) {
    this.options = options;
    this.match = options.match;
    this.me = options.me;
    this.delay = options.delay;
  }

  /** The other player's input is too far behind to go on. */
  get stuck() {
    return this.now - this.heard > MOST_GUESSES;
  }

  /** How fast to play, compared with the clock: whoever is ahead of the other waits for him, a little at a time. */
  get pace() {
    const ahead = (this.lead - this.theirLead) / 2;
    return Math.abs(ahead) < 0.4 ? 1 : 1 - clamp(ahead * 0.012, -0.02, 0.08);
  }

  /** Everything up to the last step has reached the other player. */
  get delivered() {
    return this.confirmed >= this.now - 1;
  }

  /** One step on. Call it only when it isn't stuck. */
  step(bits: InputBits) {
    this.schedule(bits);
    this.goBack();
    this.play(this.now, false);
    this.now++;
    this.settle();
  }

  /** Your input for this step takes effect `delay` steps later. */
  private schedule(bits: InputBits) {
    const { mine } = this;
    const until = this.now + this.delay;
    // the delay has become shorter, so there is input for this step already
    if (mine.length > until) {
      this.leftOver |= justPressed(bits);
      return;
    }
    while (mine.length < this.now) mine.push(0);
    mine.push(bits | this.leftOver);
    this.leftOver = 0;
    while (mine.length <= until) mine.push(stillHeld(bits));
  }

  /** Plays again from the first step that was guessed wrong. */
  private goBack() {
    const from = this.wrongFrom;
    this.wrongFrom = Infinity;
    if (from >= this.now) return;
    this.options.effects.goBackTo(from);
    this.match.load(this.saved[from % KEPT]);
    for (let step = from; step < this.now; step++) this.play(step, true);
    this.replayed += this.now - from;
  }

  private play(step: number, again: boolean) {
    const { match, me, heard, theirs, options } = this;
    this.saved[step % KEPT] = match.save();
    let other = theirs[step];
    if (step > heard) other = this.guessed[step] = heard < 0 ? 0 : stillHeld(theirs[heard]);
    const mine = this.mine[step] ?? 0;
    options.effects.begin(step, again);
    match.step(me === 0 ? [mine, other] : [other, mine]);
    this.moments[step % KEPT] = { phase: match.phase, phaseFrame: match.phaseFrame };
    if (step % CHECK_EVERY === CHECK_EVERY - 1) this.sums.set(step, match.checksum());
  }

  /** Reports the steps that can't change any more. */
  private settle() {
    const { options, heard, now } = this;
    const until = Math.min(heard, now - 1);
    while (this.settled < until) {
      const step = ++this.settled;
      options.effects.settle(step);
      const sum = this.sums.get(step);
      if (sum !== undefined) {
        this.check = { step, sum };
        this.compare();
      }
      options.onSettled?.(this.moments[step % KEPT], step);
    }
  }

  private compare() {
    const { step, sum } = this.theirCheck;
    if (step > this.settled || step < 0) return;
    const ours = this.sums.get(step);
    this.theirCheck.step = -1;
    for (const old of this.sums.keys()) if (old < step) this.sums.delete(old);
    if (ours !== undefined && ours !== sum) this.options.onMismatch?.();
  }

  /** What the other player should know now. Whatever he hasn't confirmed is in every packet, so none is missed. */
  packet(match: number): StepPacket {
    const first = this.confirmed + 1;
    return {
      match,
      now: this.now,
      heard: this.heard,
      lead: this.lead,
      checkStep: this.check.step,
      checkSum: this.check.sum,
      first,
      inputs: this.mine.slice(first),
    };
  }

  /** Packets may be lost, doubled or out of order. */
  receive({ now, heard, lead, checkStep, checkSum, first, inputs }: StepPacket) {
    this.confirmed = Math.max(this.confirmed, Math.min(heard, this.mine.length - 1));
    if (first <= this.heard + 1) {
      for (let i = this.heard + 1 - first; i < inputs.length; i++) {
        const step = ++this.heard;
        this.theirs[step] = inputs[i];
        if (step < this.now && inputs[i] !== this.guessed[step]) {
          this.wrongFrom = Math.min(this.wrongFrom, step);
        }
      }
    }
    // the average settles quickly at first, then changes slowly
    const share = Math.max(0.03, 1 / ++this.packets);
    this.lead += (this.now - now - this.lead) * share;
    this.theirLead = lead;
    if (checkStep > this.theirCheck.step) {
      this.theirCheck = { step: checkStep, sum: checkSum };
      this.compare();
    }
  }
}

/** Snapshots and moments that are kept: one for each step that can still change. */
const KEPT = MOST_GUESSES + 2;
