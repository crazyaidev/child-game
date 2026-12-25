import type { Game } from "../game";
import { gearIn } from "../fighter/player";
import { vec } from "../scene/parts";
import { Trail } from "./trail";

/** The ribbons behind fists, feet and gear. The super move has two. */
export class SwingTrails {
  private readonly main: Trail;
  private readonly second: Trail;

  constructor(private readonly game: Game) {
    this.main = new Trail(game.stage.scene, "#ff8f1f");
    this.second = new Trail(game.stage.scene, "#ffb52e");
  }

  update(seconds: number) {
    const { player, view, gearView, hitStop } = this.game;
    const { bones } = view.model;
    const move = player.state === "attack" && hitStop <= 0 ? player.move! : null;
    const swinging =
      !!move &&
      player.frame >= move.active[0] - 4 &&
      player.frame <= Math.min(move.active[1], 40) + 3;
    if (!swinging || move.shot || move.cord) this.main.update(null, outer, seconds);
    else if (move.usesGear) {
      gearView.tip(player.hand, gearIn(player.hand)!.length ?? 0.2, inner, outer);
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
