/** The most time between two presses, in milliseconds. */
const PAUSE = 600;

/** Several keys that have to be pressed one after the other. */
export class Combination {
  /** The latest presses, as far as they can still be part of it. */
  private latest: readonly string[] = [];
  private at = 0;

  private constructor(private readonly codes: readonly string[]) {}

  /** @param text such as "x y z". `null` if it isn't a combination. */
  static read(text: string): Combination | null {
    if (!/^[a-z]( [a-z])+$/.test(text)) return null;
    return new Combination(text.split(" ").map((letter) => `Key${letter.toUpperCase()}`));
  }

  /**
   * Has to hear of every press that counts, because another key in between breaks it off.
   *
   * @returns whether this was the last one that was missing
   */
  press({ code, timeStamp }: Pick<KeyboardEvent, "code" | "timeStamp">) {
    const { codes } = this;
    const before = timeStamp - this.at > PAUSE ? [] : this.latest;
    const latest = [...before, code].slice(-codes.length);
    const complete = latest.join() === codes.join();
    this.latest = complete ? [] : latest;
    this.at = timeStamp;
    return complete;
  }
}
