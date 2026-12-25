import type { Move } from "../data/moves";
import { paintColour } from "../data/gear";
import { boxHits, clamp, ease, FRAME, lerp, MAT_EDGE, sway } from "../math";
import type { Facing, GearId } from "../types";
import type { Match } from "./match";
import type { Player } from "./player";
import type { Target } from "./target";

/** Something in the air: a balloon or paint can, a big bubble or puff of foam, or a shower of small ones. */
export interface Shot {
  kind: "balloon" | "bubble" | "fizz";
  /** Who threw or blew it: a place in the match. */
  owner: number;
  /** The gear it came from. */
  gear: GearId;
  move: Move;
  age: number;
  life: number;
  x: number;
  y: number;
  previousX: number;
  previousY: number;
  direction: Facing;
  vx: number;
  vy: number;
  gravity: number;
  radius: number;
  /** Picks its colour, and keeps bubbles from wobbling in step. */
  hue: number;
  tint?: string;
  /** Skids along the floor instead of bursting on it. */
  skids?: boolean;
  /** The robot has already made up his mind about it. */
  noticed?: boolean;
  /** Something hit it, so it bursts on the next step. */
  burst?: boolean;
}

/** How long a throw takes to come down, in seconds. */
const LOB_TIME = 0.5;

export class Shots {
  list: Shot[] = [];

  constructor(private readonly match: Match) {}

  clear() {
    this.list.length = 0;
  }

  /** Lets go of whatever the move throws or blows. */
  launch(move: Move, player: Player) {
    const { random, fx } = this.match;
    const target = this.match.opponentOf(player);
    const { facing } = player;
    const gear = player.hand as GearId;
    if (move.shot !== "fizz" || player.ammo[gear]! > 0) player.ammo[gear]!--;
    const [forward, up] = move.releaseFrom!;
    const x = player.x + facing * forward;
    const y = player.y + up;
    const shot: Shot = {
      kind: move.shot!,
      owner: player.index,
      gear,
      move,
      age: 0,
      life: 200,
      x,
      y,
      previousX: x,
      previousY: y,
      direction: facing,
      vx: 0,
      vy: 0,
      gravity: 0,
      radius: 0.045,
      hue: Math.floor(random.next() * 3) + player.attackCount,
    };

    if (shot.kind === "bubble") {
      this.list.push({ ...shot, vx: facing * 1.5, radius: 0.04, life: 260 });
      return;
    }
    if (shot.kind === "fizz") {
      for (let i = 0; i < 3; i++) {
        const vx = facing * (0.7 + 0.55 * i);
        this.list.push({ ...shot, vx, vy: -1.5 - 0.2 * i, radius: 0.055, life: 56, hue: i });
      }
      return;
    }
    shot.hue = player.ammo[gear]! + 1;
    if (gear === "paint") shot.tint = paintColour(shot.hue);
    if (move.flat) Object.assign(shot, { vx: facing * 2.7, vy: 0.25, gravity: 1.6, skids: true });
    else if (move.down) Object.assign(shot, { vx: facing * 1.9, vy: -1.0, gravity: 4 });
    else {
      // aimed to come down on whoever he is after
      const spot = target ? target.x + target.vx * 0.3 : player.x + facing;
      const distance = (spot - player.x) * facing - forward;
      shot.vx = facing * clamp(distance / LOB_TIME, 1.1, 3.7);
      shot.vy = 1.0;
      shot.gravity = 6;
    }
    fx.sound("whoosh");
    this.list.push(shot);
  }

  step() {
    for (let i = this.list.length - 1; i >= 0; i--) {
      if (this.stepOne(this.list[i])) this.list.splice(i, 1);
    }
  }

  /** Moves a shot along. Returns true when it is gone. */
  private stepOne(shot: Shot) {
    const { match } = this;
    const owner = match.players[shot.owner];
    const target = match.opponentOf(owner);
    shot.age++;
    shot.previousX = shot.x;
    shot.previousY = shot.y;
    const over = shot.age > shot.life || Math.abs(shot.x) > MAT_EDGE + 0.45;
    this.fly(shot, target);

    const r = shot.radius;
    const met =
      match.phase === "fight" &&
      target?.inTheWay &&
      boxHits(
        shot.x,
        1,
        [-r, r, shot.y - r, shot.y + r],
        target.x,
        target.halfWidth * 0.85,
        target.y,
        target.y + target.height,
      );
    if (met) {
      if (shot.kind === "balloon") {
        this.splash(shot, true);
        target.takeHit(shot.move, owner, shot);
      } else if (shot.kind === "fizz") {
        this.pop(shot, 3);
        target.takeHit(shot.move, owner, shot);
      } else if (target.burstsBubbles || shot.burst) this.pop(shot);
      else target.trap(shot);
      return true;
    }
    if (shot.burst) {
      this.pop(shot);
      return true;
    }
    if (shot.kind === "balloon" && shot.y < 0.035) {
      this.splash(shot, false);
      return true;
    }
    if (over && shot.kind !== "balloon") this.pop(shot, 3);
    return over;
  }

  private fly(shot: Shot, target: Target | null) {
    if (shot.kind === "bubble") {
      // it drifts towards somebody's middle and grows
      const goal = target?.middle ?? 0.42;
      shot.vx = lerp(shot.vx, shot.direction * 0.66, 0.05);
      shot.y += (goal - shot.y) * 0.025 + 0.0016 * sway(shot.age * 0.11);
      shot.radius = 0.04 + 0.11 * ease.out(Math.min(1, shot.age / 24));
      shot.x += shot.vx * FRAME;
      return;
    }
    const drag = shot.kind === "fizz" ? 0.972 : 1;
    shot.vy = (shot.vy - shot.gravity * FRAME) * drag;
    if (shot.kind === "fizz") shot.vx *= drag;
    shot.x += shot.vx * FRAME;
    shot.y += shot.vy * FRAME;
    if (shot.skids && shot.y < 0.05 && shot.vy < 0) {
      shot.y = 0.05;
      shot.vy = 0.32;
    }
  }

  /** A balloon or can bursts. Next to somebody's feet, even a miss makes him wet. */
  private splash(shot: Shot, hit: boolean) {
    const { match } = this;
    const { fx } = match;
    if (shot.tint) {
      fx.sound("splat");
      fx.impact("paint", shot.x, Math.max(0.06, shot.y), 9, shot.tint);
    } else {
      fx.sound("splash");
      fx.impact("drop", shot.x, Math.max(0.05, shot.y), 9);
    }
    const owner = match.players[shot.owner];
    const target = match.opponentOf(owner);
    if (hit || !target || target.y >= 0.1) return;
    if (Math.abs(target.x - shot.x) >= target.halfWidth + 0.17) return;
    target.takeHit(
      {
        ...shot.move,
        damage: 4,
        stun: 12,
        push: 0.3,
        lift: 0,
        low: true,
        word: false,
        hitStop: 2,
        soak: 150,
      },
      owner,
      shot,
    );
  }

  /** A bubble or a puff of foam goes. */
  pop({ x, y, gear }: Pick<Shot, "x" | "y" | "gear">, bits = 7) {
    const { fx } = this.match;
    const foam = gear === "foam";
    fx.impact(foam ? "foam" : "soap", x, y, bits);
    fx.sound(foam ? "pff" : "pop");
  }
}
