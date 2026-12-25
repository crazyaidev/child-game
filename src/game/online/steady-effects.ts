import type { Effects } from "../sim/effects";

/** An effect counts as the same when it comes this many steps earlier or later than before. */
const SAME_WITHIN = 4;
/** After this many steps nothing goes back any more. */
const REMEMBERED = 40;

interface Played {
  step: number;
  what: string;
  /** The match has gone back, and it isn't clear yet whether this one happens again. */
  open: boolean;
}

/**
 * When a match goes back a few steps and plays them again, most effects come round a second time. This lets only the
 * new ones through. Big announcements wait until their step is settled, so they never have to be taken back.
 */
export class SteadyEffects implements Effects {
  private step = 0;
  private replaying = false;
  private played: Played[] = [];
  private waiting: { step: number; play: () => void }[] = [];

  constructor(private readonly live: Effects) {}

  /** Before each step. */
  begin(step: number, replaying: boolean) {
    this.step = step;
    this.replaying = replaying;
    if (step % REMEMBERED === 0) {
      this.played = this.played.filter((played) => played.step > step - REMEMBERED);
    }
  }

  /** The match goes back to before this step. */
  goBackTo(step: number) {
    for (const played of this.played) played.open = played.step >= step - SAME_WITHIN;
    this.waiting = this.waiting.filter((waiting) => waiting.step < step);
  }

  /** Nothing up to and including this step can change any more. */
  settle(step: number) {
    while (this.waiting.length && this.waiting[0].step <= step) this.waiting.shift()!.play();
  }

  private once(what: string, play: () => void) {
    const { step } = this;
    if (this.replaying) {
      const before = this.played.find(
        (played) =>
          played.open && played.what === what && Math.abs(played.step - step) <= SAME_WITHIN,
      );
      if (before) {
        before.open = false;
        before.step = step;
        return;
      }
    }
    this.played.push({ step, what, open: false });
    play();
  }

  sound: Effects["sound"] = (id) => this.once(id, () => this.live.sound(id));
  burst: Effects["burst"] = (...a) => this.once("burst", () => this.live.burst(...a));
  dust: Effects["dust"] = (...a) => this.once("dust", () => this.live.dust(...a));
  splinters: Effects["splinters"] = (...a) => {
    this.once("splinters", () => this.live.splinters(...a));
  };
  impact: Effects["impact"] = (...a) => this.once(`impact ${a[0]}`, () => this.live.impact(...a));
  emit: Effects["emit"] = (...a) => this.once(`emit ${a[0]}`, () => this.live.emit(...a));
  shake: Effects["shake"] = (amount) => this.once("shake", () => this.live.shake(amount));
  stir: Effects["stir"] = (force) => this.once("stir", () => this.live.stir(force));
  say: Effects["say"] = (...a) => this.once(`say ${a[0]}`, () => this.live.say(...a));

  spotlight: Effects["spotlight"] = (...a) => {
    this.once(`spotlight ${a[0]}`, () => this.live.spotlight(...a));
  };

  announce: Effects["announce"] = (...a) => {
    const { step } = this;
    this.waiting.push({ step, play: () => this.live.announce(...a) });
  };

  moved = () => {
    if (!this.replaying) this.live.moved();
  };
}
