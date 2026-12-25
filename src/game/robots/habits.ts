import { MOVES, type MoveId } from "../data/moves";
import { clamp } from "../math";

type Kind = "low" | "air" | "punch" | "other";

/** The robots remember what you lean on: use one kind of attack again and again, and they start to guard against it. */
export class Habits {
  /** Goes up with every attack and cools down with time. */
  heat = 0;
  private readonly recent: Kind[] = [];

  note(id: MoveId) {
    this.heat++;
    this.recent.push(kindOf(id));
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

function kindOf(id: MoveId): Kind {
  if (MOVES[id].low) return "low";
  if (id === "fly" || id === "hammer") return "air";
  if (["jab", "cross", "upper", "low"].includes(id)) return "punch";
  return "other";
}
