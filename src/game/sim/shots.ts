import type { Move, ShotKind } from "../data/moves";
import { paintColour } from "../data/gear";
import { boxHits, clamp, ease, FRAME, lerp, ARENA_EDGE, sway } from "../math";
import type { Facing, GearId } from "../types";
import type { Match } from "./match";
import type { Player } from "./player";
import type { Target } from "./target";

/** Something in the air: a cloth bag or a paint can, a puff of foam or a shower of it, or the air itself. */
export interface Shot {
  kind: ShotKind;
  /** Who threw or blew it: a place in the match. */
  owner: number;
  /** The gear it came from. A gust needs none. */
  gear: GearId | null;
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
  /** Picks its colour, and keeps puffs of foam from wobbling in step. */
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
    if (move.shot === "gust") {
      this.blow(move, player);
      return;
    }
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

    if (shot.kind === "puff") {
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

  /** Wings beat, and the air strikes. There is only one gust of each fighter at a time. */
  private blow(move: Move, { index, x, y, facing, attackCount }: Player) {
    if (this.list.some((shot) => shot.kind === "gust" && shot.owner === index)) return;
    const [forward, up] = move.releaseFrom!;
    const from = x + facing * forward;
    this.match.fx.sound("gust");
    this.list.push({
      kind: "gust",
      owner: index,
      gear: null,
      move,
      age: 0,
      life: 70,
      x: from,
      y: y + up,
      previousX: from,
      previousY: y + up,
      direction: facing,
      vx: facing * 2,
      vy: 0,
      gravity: 0,
      radius: 0.15,
      hue: attackCount,
    });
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
    const over = shot.age > shot.life || Math.abs(shot.x) > ARENA_EDGE + 0.45;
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
      if (shot.kind === "thrown") {
        this.land(shot, true);
        target.takeHit(shot.move, owner, shot);
      } else if (shot.kind === "gust") target.takeHit(shot.move, owner, shot);
      else if (shot.kind === "fizz") {
        this.pop(shot, 3);
        target.takeHit(shot.move, owner, shot);
      } else if (!target.bury || target.shakesOffFoam || shot.burst) this.pop(shot);
      else target.bury(shot);
      return true;
    }
    if (shot.burst && shot.kind !== "gust") {
      this.pop(shot);
      return true;
    }
    if (shot.kind === "thrown" && shot.y < 0.035) {
      this.land(shot, false);
      return true;
    }
    if (over && shot.kind !== "thrown" && shot.kind !== "gust") this.pop(shot, 3);
    return over;
  }

  private fly(shot: Shot, target: Target | null) {
    if (shot.kind === "puff") {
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

  /** A bag drops, or a can bursts. Paint splashes: next to his feet, even a miss counts. */
  private land(shot: Shot, hit: boolean) {
    const { match } = this;
    const { fx } = match;
    const y = Math.max(0.05, shot.y);
    if (!shot.tint) {
      fx.sound("pad");
      fx.impact("grain", shot.x, y, 6);
      return;
    }
    fx.sound("splat");
    fx.impact("paint", shot.x, y, 9, shot.tint);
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
        hitStop: 2,
        soak: 150,
      },
      owner,
      shot,
    );
  }

  /** A puff of foam falls apart. */
  pop({ x, y }: Pick<Shot, "x" | "y">, bits = 7) {
    const { fx } = this.match;
    fx.impact("foam", x, y, bits);
    fx.sound("pff");
  }
}
