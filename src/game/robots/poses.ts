import type { Pose } from "../data/foes";
import { clamp, ease, lerp, PI } from "../math";
import type { Expression } from "./face";
import type { Robot } from "../sim/robot";
import type { RobotRig } from "./rig";

const KEYS = [
  "bx",
  "by",
  "lean",
  "tw",
  "roll",
  "hp",
  "hy",
  "hr",
  "sq",
  "ax",
  "ay",
  "cx",
  "cy",
  "nx",
  "ny",
  "nz",
  "fx",
  "fy",
  "fz",
] as const satisfies readonly (keyof Pose)[];

/**
 * Turns what a robot is doing into a pose, and glides his body towards it.
 *
 * @param now the pose he has on screen
 * @param time steps of the current phase, in seconds
 */
export function poseRobot(robot: Robot, rig: RobotRig, now: Pose, time: number) {
  const pose = { ...robot.foe.idle };
  const speed = shape(robot, pose, time);
  for (const key of KEYS) now[key] = lerp(now[key], pose[key], speed);
  rig.pose(now);
  rig.face.show(expressionOf(robot, time));
  turnKeyAndDial(robot, rig, time);
}

/** Changes `q` from standing still to what he is doing. Returns how fast to get there, from 0 to 1. */
function shape(robot: Robot, q: Pose, t: number): number {
  const { foe, frame } = robot;
  const still = foe.idle;
  switch (robot.state) {
    case "free": {
      const walking = clamp(Math.abs(robot.vx) / 0.2, 0, 1);
      const step = robot.strides * 6.283;
      q.by = -0.012 + 0.012 * Math.sin(t * 5.2);
      q.ny += 0.012 * Math.sin(t * 5.2 + 1);
      q.fy += 0.012 * Math.sin(t * 5.2 + 2);
      q.hr = 0.05 * Math.sin(t * 2.6);
      q.ax += 0.065 * Math.cos(step) * walking;
      q.ay = Math.max(0, 0.045 * Math.sin(step)) * walking;
      q.cx -= 0.065 * Math.cos(step) * walking;
      q.cy = Math.max(0, -0.045 * Math.sin(step)) * walking;
      q.by += 0.012 * Math.cos(step * 2) * walking;
      q.roll = 0.05 * Math.sin(step) * walking;
      return 0.32;
    }
    case "attack":
      return shapeAttack(robot, q, t);
    case "guard":
    case "guardhit":
      Object.assign(q, foe.brace);
      if (robot.state === "guardhit") {
        q.bx = -0.05 * (1 - frame / 12);
        q.lean -= 0.12 * (1 - frame / 12);
      }
      return 0.5;
    case "hit": {
      const hurt = 1 - ease.inOut(clamp(frame / robot.stun, 0, 1));
      if (robot.hitHigh) {
        q.lean = -0.38 * hurt;
        q.hp = -0.35 * hurt;
        q.bx = -0.04 * hurt;
        q.tw = still.tw - 0.35 * hurt;
      } else {
        q.lean = 0.48 * hurt;
        q.bx = -0.07 * hurt;
        q.hp = 0.3 * hurt;
        q.by = -0.03 * hurt;
      }
      q.nx = lerp(still.nx, 0.02, hurt);
      q.ny += 0.07 * hurt;
      q.nz += 0.1 * hurt;
      q.fx = lerp(still.fx, 0.06, hurt);
      q.fy += 0.09 * hurt;
      q.fz -= 0.08 * hurt;
      q.sq = -0.06 * hurt;
      return 0.6;
    }
    case "air":
      q.lean = -0.9;
      q.hp = -0.4;
      q.nx = 0.16;
      q.ny += 0.34;
      q.nz += 0.1;
      q.fx = 0.12;
      q.fy += 0.38;
      q.fz -= 0.1;
      q.ax = 0.16;
      q.ay = 0.1;
      q.cx = 0.24;
      q.cy = 0.16;
      return 0.3;
    case "down":
    case "off":
      q.lean = -1.42;
      q.by = -foe.hipHeight + 0.115 / (foe.scale ?? 1);
      q.bx = -0.1;
      q.hp = 0.1;
      q.nx = -0.22;
      q.ny = 0.03;
      q.nz += 0.12;
      q.fx = -0.2;
      q.fy = 0.03;
      q.fz -= 0.13;
      q.ax = 0.24;
      q.ay = 0;
      q.cx = 0.28;
      q.cy = 0.03;
      return 0.35;
    case "rise": {
      const up = ease.inOut(clamp(frame / 26, 0, 1));
      q.lean = lerp(-1.42, still.lean, up);
      q.by = lerp(-foe.hipHeight + 0.115, 0, up) - 0.05 * Math.sin(PI * up);
      q.bx = lerp(-0.1, 0, up);
      q.ax = lerp(0.24, still.ax, up);
      q.cx = lerp(0.28, still.cx, up);
      return 0.5;
    }
    case "bubble":
      q.roll = 0.3 * Math.sin(t * 2.3);
      q.lean = 0.25 * Math.sin(t * 1.7 + 1);
      q.hr = 0.3 * Math.sin(t * 2.6);
      q.nx = 0.12 + 0.03 * Math.sin(t * 9);
      q.ny += 0.2;
      q.nz += 0.05;
      q.fx = 0.1;
      q.fy += 0.18 + 0.03 * Math.sin(t * 9 + 2);
      q.ay = 0.07 + 0.04 * Math.sin(t * 8);
      q.cy = 0.07 - 0.04 * Math.sin(t * 8);
      return 0.2;
    case "dizzy":
      q.roll = 0.16 * Math.sin(t * 7);
      q.lean = 0.05 + 0.12 * Math.sin(t * 7 + 1.2);
      q.hr = 0.3 * Math.sin(t * 7 + 0.6);
      q.ny -= 0.08;
      q.fy -= 0.1;
      q.by = -0.03;
      return 0.32;
    case "win": {
      const hop = Math.abs(Math.sin(t * 6));
      q.by = 0.03 * hop;
      q.ny += 0.3;
      q.fy += 0.32;
      q.nz += 0.08;
      q.fz -= 0.08;
      q.nx = 0.1;
      q.fx = 0.1;
      q.sq = 0.06 * (hop - 0.5);
      q.tw = -1.1;
      return 0.32;
    }
  }
}

/** Between the two poses of an attack that lie around this frame. */
function shapeAttack(robot: Robot, q: Pose, t: number) {
  const { frame } = robot;
  const { poses, hits, rush } = robot.attack!;
  const still = robot.foe.idle;
  let i = 0;
  while (i < poses.length - 2 && frame >= poses[i + 1][0]) i++;
  const [from, a] = poses[i];
  const [to, b] = poses[i + 1];
  const share = clamp((frame - from) / (to - from), 0, 1);
  const eased = to - from <= 8 ? ease.out(share) : ease.inOut(share);
  for (const key of KEYS) q[key] = lerp(a[key] ?? still[key], b[key] ?? still[key], eased);
  // he shivers while he winds up
  if (frame < hits[0][0] - 6 && frame > 8) q.roll += 0.018 * Math.sin(t * 60);
  if (rush && frame >= rush[0] && frame <= rush[1]) {
    const run = frame * 0.55;
    q.ax = 0.09 * Math.cos(run);
    q.ay = Math.max(0, 0.06 * Math.sin(run));
    q.cx = -0.09 * Math.cos(run);
    q.cy = Math.max(0, -0.06 * Math.sin(run));
  }
  return 0.75;
}

export function expressionOf(robot: Robot, time: number): Expression {
  const { state, frame } = robot;
  if (state === "off" || robot.hp <= 0) return "off";
  if (["hit", "air", "down", "dizzy", "bubble"].includes(state)) return "hurt";
  if (state === "attack" && frame < robot.attack!.hits[0][0]) {
    return frame % 10 < 5 ? "warn" : "angry";
  }
  if (state === "win") return "win";
  if (state === "attack" || robot.angry) return "angry";
  return time % 3.1 < 0.12 ? "blink" : "idle";
}

/** The key on his back turns more slowly as he winds down, and so do the hands of his dial. */
function turnKeyAndDial({ state, hp, maxHp, foe }: Robot, rig: RobotRig, time: number) {
  const wind = hp / maxHp;
  if (state !== "off") rig.key.rotateY(-(0.04 + 0.1 * wind));
  const { h: hour, m: minute } = rig.dial;
  if (minute) {
    minute.rotation.x =
      foe.kind === "tick"
        ? -time * (2 + 4 * wind)
        : 2.4 - 4.6 * (1 - wind) + 0.06 * Math.sin(time * 30);
  }
  if (hour) hour.rotation.x = -time * 0.4;
}
