import type { Game } from "./game";
import { lerp } from "./math";
import type { Wish } from "./sim/input";

/** Steps after which somebody who has just been picked shows a technique. */
const GREETING = 46;

/** While you choose, your fighter shows what he can do. */
export class Showcase {
  private wish: Wish | null = null;
  private wait = 0;

  constructor(private readonly game: Game) {}

  /** Somebody new stands there. */
  begin() {
    this.show("special1", GREETING);
  }

  /** Does something from the list of techniques. */
  show(wish: Wish, wait = 1) {
    this.wish = wish;
    this.wait = wait;
  }

  /** Every step while you choose. */
  step() {
    const { player, match } = this.game;
    const idle = player.state === "stance" && !match.shots.list.length;
    if (idle) player.x = lerp(player.x, 0, 0.09);
    if (!this.wish || --this.wait > 0 || !idle) return;
    if (this.wish === "super") player.power = 100;
    player.input.want(this.wish);
    this.wish = null;
  }
}
