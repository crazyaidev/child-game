import type { Actor } from "../fighter/actor";
import { vec } from "../scene/parts";
import { gearIn } from "../sim/player";
import { Trail } from "./trail";

/** The ribbons behind fists, feet and gear. The super move has two. */
export class SwingTrails {
  private readonly main: Trail;
  private readonly second: Trail;

  constructor(private readonly actor: Actor) {
    const { scene } = actor.game.stage;
    this.main = new Trail(scene, "#ff8f1f");
    this.second = new Trail(scene, "#ffb52e");
  }

  update(seconds: number) {
    const { player, bones, gear, game } = this.actor;
    const move = player.state === "attack" && game.match.hitStop <= 0 ? player.move! : null;
    const swinging =
      !!move &&
      player.frame >= move.active[0] - 4 &&
      player.frame <= Math.min(move.active[1], 40) + 3;
    if (!swinging || move.shot || move.cord) this.main.update(null, outer, seconds);
    else if (move.usesGear) {
      gear.tip(player.hand, gearIn(player.hand)!.length ?? 0.2, inner, outer);
      this.main.update(inner, outer, seconds);
    } else {
      const kick = /Kick|Sweep/.test(move.clip);
      const left = move.super || ["Jab", "LowJab", "AirPunch"].includes(move.clip);
      const side = left ? "Left" : "Right";
      bones[`${side}${kick ? "Foot" : "ForeArm"}`].getWorldPosition(inner);
      bones[`${side}${kick ? "ToeBase" : "HandMiddle1"}`].getWorldPosition(outer);
      this.main.update(inner.lerp(outer, 0.55), outer, seconds);
    }
    if (swinging && move.super) {
      bones.RightForeArm.getWorldPosition(inner);
      bones.RightHandMiddle1.getWorldPosition(outer);
      this.second.update(inner.lerp(outer, 0.55), outer, seconds);
    } else this.second.update(null, outer, seconds);
  }
}

const inner = vec();
const outer = vec();
