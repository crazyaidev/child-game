/** One key, with the ones that are held down together with it. */
interface Stroke {
  letter: string;
  shift: boolean;
  ctrl: boolean;
}

/** The most time between two strokes, in milliseconds. */
const PAUSE = 1500;

/** The letter on a key, wherever it is on this keyboard. */
const lettersOf = ({ code, key }: Pick<KeyboardEvent, "code" | "key">) => [
  /^Key([A-Z])$/.exec(code)?.[1].toLowerCase(),
  key.toLowerCase(),
];

/** Several strokes, one after the other. It doesn't matter which key of a stroke comes first. */
export class Combination {
  /** How many strokes have been done, and when the last one was. */
  private done = 0;
  private at = 0;
  private readonly down = new Set<string>();

  private constructor(private readonly strokes: readonly Stroke[]) {}

  /** @param text such as "shift+x ctrl+y". `null` if it isn't a combination. */
  static read(text: string): Combination | null {
    const strokes = text.split(" ").map((stroke): Stroke => {
      const parts = stroke.split("+");
      const letter = parts.pop() ?? "";
      return { letter, shift: parts.includes("shift"), ctrl: parts.includes("ctrl") };
    });
    const complete = strokes.every(
      ({ letter, shift, ctrl }) => /^[a-z]$/.test(letter) && (shift || ctrl),
    );
    return complete ? new Combination(strokes) : null;
  }

  /** @returns whether this was the last stroke of all */
  press(event: KeyboardEvent) {
    if (event.repeat) return false;
    for (const letter of lettersOf(event)) if (letter) this.down.add(letter);
    if (this.done && event.timeStamp - this.at > PAUSE) this.done = 0;
    if (this.fits(event, this.strokes[this.done])) this.done++;
    // or he begins again
    else if (this.done && this.fits(event, this.strokes[0])) this.done = 1;
    else return false;
    this.at = event.timeStamp;
    if (this.done < this.strokes.length) return false;
    this.done = 0;
    return true;
  }

  release(event: KeyboardEvent) {
    // a Mac says nothing about keys that are let go while this one is held
    if (event.key === "Meta") this.down.clear();
    for (const letter of lettersOf(event)) if (letter) this.down.delete(letter);
  }

  /** Nobody holds a key any more. */
  forget() {
    this.done = 0;
    this.down.clear();
  }

  /** With these keys held down, this one belongs to the combination. By itself it means nothing. */
  owns(event: KeyboardEvent) {
    const letters = lettersOf(event);
    return this.strokes.some(
      ({ letter, ctrl }) => ctrl && (event.ctrlKey || event.metaKey) && letters.includes(letter),
    );
  }

  private fits({ shiftKey, ctrlKey, metaKey }: KeyboardEvent, { letter, shift, ctrl }: Stroke) {
    return this.down.has(letter) && (!shift || shiftKey) && (!ctrl || ctrlKey || metaKey);
  }
}
