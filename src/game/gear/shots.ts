import type { Move } from "../data/moves";
import { IMPACTS } from "../effects/impacts";
import type { Game } from "../game";
import { boxHits, clamp, ease, FRAME, lerp, MAT_EDGE } from "../math";
import type { Facing, GearId } from "../types";
import { paintColour } from "./models";

/** Something in the air: a balloon or paint can, a big bubble or puff of foam, or a shower of small ones. */
export interface Shot {
  kind: "balloon" | "bubble" | "fizz";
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

/** How long a throw at the robot takes, in seconds. */
const LOB_TIME = 0.5;

export class Shots {
  readonly list: Shot[] = [];

  constructor(private readonly game: Game) {}

  clear() {
    this.list.length = 0;
  }

  /** Lets go of whatever the move throws or blows. */
  launch(move: Move) {
    const { player, robot, random, sound } = this.game;
    const { facing } = player;
    const gear = player.hand as GearId;
    if (move.shot !== "fizz" || player.ammo[gear]! > 0) player.ammo[gear]!--;
    const [forward, up] = move.releaseFrom!;
    const x = player.x + facing * forward;
    const y = player.y + up;
    const shot: Shot = {
      kind: move.shot!,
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
      // aimed to come down on the robot
      const distance = (robot.x + robot.vx * 0.3 - player.x) * facing - forward;
      shot.vx = facing * clamp(distance / LOB_TIME, 1.1, 3.7);
      shot.vy = 1.0;
      shot.gravity = 6;
    }
    sound.play("whoosh");
    this.list.push(shot);
  }

  step() {
    for (let i = this.list.length - 1; i >= 0; i--) {
      if (this.stepOne(this.list[i])) this.list.splice(i, 1);
    }
  }

  /** Moves a shot along. Returns true when it is gone. */
  private stepOne(shot: Shot) {
    const { game } = this;
    const { robot } = game;
    shot.age++;
    shot.previousX = shot.x;
    shot.previousY = shot.y;
    const over = shot.age > shot.life || Math.abs(shot.x) > MAT_EDGE + 0.45;
    this.fly(shot);

    const robotThere = game.phase === "fight" && !["off", "down", "bubble"].includes(robot.state);
    const r = shot.radius;
    const met =
      robotThere &&
      boxHits(
        shot.x,
        1,
        [-r, r, shot.y - r, shot.y + r],
        robot.x,
        robot.halfWidth * 0.85,
        robot.y,
        robot.y + robot.height,
      );
    if (met) {
      if (shot.kind === "balloon") {
        this.splash(shot, true);
        robot.hurt(shot.move, shot);
      } else if (shot.kind === "fizz") {
        this.pop(shot, 3);
        robot.hurt(shot.move, shot);
      } else if (robot.soapy > 0 || robot.safeFor > 0 || shot.burst || robot.attack?.rush) {
        this.pop(shot);
      } else robot.trap(shot);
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

  private fly(shot: Shot) {
    const { robot } = this.game;
    if (shot.kind === "bubble") {
      // it drifts towards the robot's middle and grows
      const goal = robot.state === "off" ? 0.42 : robot.y + Math.min(0.42, robot.foe.height * 0.5);
      shot.vx = lerp(shot.vx, shot.direction * 0.66, 0.05);
      shot.y += (goal - shot.y) * 0.025 + 0.0016 * Math.sin(shot.age * 0.11);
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

  /** A balloon or can bursts. Near the robot's feet, even a miss makes him wet. */
  private splash(shot: Shot, hit: boolean) {
    const { particles, random, robot, sound } = this.game;
    if (shot.tint) {
      sound.play("splat");
      IMPACTS.paint(particles, random, shot.x, Math.max(0.06, shot.y), 9, shot.tint);
    } else {
      sound.play("splash");
      IMPACTS.drop(particles, random, shot.x, Math.max(0.05, shot.y), 9);
    }
    if (hit || robot.y >= 0.1 || Math.abs(robot.x - shot.x) >= robot.halfWidth + 0.17) return;
    robot.hurt(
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
      shot,
    );
  }

  /** A bubble or a puff of foam goes. */
  pop({ x, y, gear }: Pick<Shot, "x" | "y" | "gear">, bits = 7) {
    const { particles, random, sound } = this.game;
    const foam = gear === "foam";
    IMPACTS[foam ? "foam" : "soap"](particles, random, x, y, bits);
    sound.play(foam ? "pff" : "pop");
  }
}
