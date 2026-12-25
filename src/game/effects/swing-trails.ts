import { Color } from "three";
import type { Limb } from "../data/moves";
import type { Actor } from "../fighter/actor";
import { vec } from "../scene/parts";
import { gearIn } from "../sim/player";
import { Trail } from "./trail";

/** The ribbons behind fists, feet and gear, in the fighter's own colour. Whoever strikes with both hands has two. */
export class SwingTrails {
  private readonly main: Trail;
  private readonly second: Trail;

  constructor(private readonly actor: Actor) {
    const { scene } = actor.game.stage;
    this.main = new Trail(scene);
    this.second = new Trail(scene);
  }

  /** Somebody else has stepped onto the platform. */
  dye(colour: string) {
    for (const { colour: own } of [this.main, this.second]) own.set(colour).lerp(LIGHT, 0.55);
  }

  update(seconds: number) {
    const { player, gear, game } = this.actor;
    const move = player.state === "attack" && game.match.hitStop <= 0 ? player.move! : null;
    const swinging =
      !!move &&
      player.frame >= move.active[0] - 4 &&
      player.frame <= Math.min(move.active[1], 40) + 3;
    if (!swinging || move.shot || move.cord) this.main.update(null, outer, seconds);
    else if (move.usesGear) {
      gear.tip(gearIn(player.hand)!.length ?? 0.2, inner, outer);
      this.main.update(inner, outer, seconds);
    } else this.follow(this.main, move.limbs?.[0], seconds);
    this.follow(this.second, swinging && !move.usesGear ? move.limbs?.[1] : undefined, seconds);
  }

  private follow(trail: Trail, limb: Limb | undefined, seconds: number) {
    if (!limb) {
      trail.update(null, outer, seconds);
      return;
    }
    const { bones } = this.actor;
    const [from, to] = ENDS[limb];
    bones[from].getWorldPosition(inner);
    bones[to].getWorldPosition(outer);
    trail.update(inner.lerp(outer, 0.55), outer, seconds);
  }
}

/** The bones at both ends of what strikes. */
const ENDS: Record<Limb, readonly [from: string, to: string]> = {
  leftHand: ["LeftForeArm", "LeftHandMiddle1"],
  rightHand: ["RightForeArm", "RightHandMiddle1"],
  leftFoot: ["LeftFoot", "LeftToeBase"],
  rightFoot: ["RightFoot", "RightToeBase"],
};

const LIGHT = new Color("#fff6e2");
const inner = vec();
const outer = vec();
