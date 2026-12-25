import type { Move } from "../data/moves";
import { clamp } from "../math";

type Kind = "low" | "air" | "punch" | "other";

/** The robots remember what you lean on: use one kind of attack again and again, and they start to guard against it. */
export class Habits {
  /** Goes up with every attack and cools down with time. */
  heat = 0;
  private readonly recent: Kind[] = [];

  note(move: Move) {
    this.heat++;
    this.recent.push(kindOf(move));
    if (this.recent.length > 9) this.recent.shift();
  }

  cool() {
    this.heat *= 0.988;
  }

  forget() {
    this.heat = 0;
    this.recent.length = 0;
  }

  /** How one-sided the last attacks were, from 0 to 1. */
  get leaning() {
    if (this.recent.length < 4) return 0;
    const counts = new Map<Kind, number>();
    for (const kind of this.recent) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    const share = Math.max(...counts.values()) / this.recent.length;
    return clamp((share - 0.45) / 0.55, 0, 1);
  }
}

function kindOf({ low, air, usesGear, rank, height }: Move): Kind {
  if (low) return "low";
  if (air) return "air";
  return !usesGear && rank < 3 && height[0] >= 0.25 ? "punch" : "other";
}
