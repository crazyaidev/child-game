import { Color } from "three";
import type { Pose } from "../data/foes";
import { lerp } from "../math";
import type { Robot } from "../sim/robot";
import { poseRobot } from "./poses";
import type { RobotRig } from "./rig";

const wetness = new Color();

/** Draws a wooden man: where he stands, his pose, his eyes, and whether he is wet. */
export class RobotView {
  /** The pose on screen, which glides towards the one he wants. */
  private pose: Pose;

  constructor(readonly rig: RobotRig) {
    this.pose = { ...rig.foe.idle };
  }

  get foe() {
    return this.rig.foe;
  }

  show(visible: boolean) {
    this.rig.group.visible = visible;
  }

  /** Stands up straight, for a new round. */
  reset() {
    this.pose = { ...this.foe.idle };
  }

  /**
   * After every step of the fight.
   *
   * @param time steps of the current phase, in seconds
   */
  follow(robot: Robot, time: number) {
    poseRobot(robot, this.rig, this.pose, time);
  }

  /** @param alpha how far the screen is between two steps of the fight */
  draw(robot: Robot, alpha: number, mirror: number) {
    const { group } = this.rig;
    const scale = (this.foe.scale ?? 1) * robot.size;
    group.position.set(
      lerp(robot.previousX, robot.x, alpha) * mirror,
      lerp(robot.previousY, robot.y, alpha),
      0,
    );
    group.scale.set(scale * robot.facing * mirror, scale, scale);
    this.colour(robot);
    group.updateMatrixWorld(true);
  }

  /** Soaked, splashed with colour, or lighting up after a hit. */
  private colour({ wet, wetTint, flash }: Robot) {
    const soaked = (wetTint ? 0.8 : 0.62) * Math.min(1, wet / 40);
    wetness.set(wetTint ?? "#3f9cf5");
    for (const { material, dry } of this.rig.paintwork) {
      material.color.copy(dry).lerp(wetness, soaked);
      material.emissive.set(flash > 0 ? "#ffe2b8" : "#000000");
      material.emissiveIntensity = flash > 0 ? (0.22 * flash) / 5 : 0;
    }
  }
}
