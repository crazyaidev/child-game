import type * as THREE from "three";
import { SwingTrails } from "../effects/swing-trails";
import type { Game } from "../game";
import { GearView } from "../gear/gear-view";
import type { Wearer } from "../outfits/tailor";
import type { Player } from "../sim/player";
import type { Facing, FighterId, OutfitId } from "../types";
import type { ModelLibrary } from "./library";
import { dressModel } from "./model";
import { FighterView } from "./view";

/** Everything you see of one player: his body, his clothes, and what he holds. */
export class Actor implements Wearer {
  /** Whom he shows. Every match has new players. */
  player: Player;
  view!: FighterView;
  outfit!: OutfitId;
  readonly gear: GearView;
  /** A little closer or further away, when two stand side by side. */
  depth = 0;
  private readonly trails: SwingTrails;
  /** One for each fighter he has been. */
  private readonly views = new Map<FighterId, FighterView>();

  constructor(
    readonly game: Game,
    player: Player,
  ) {
    this.player = player;
    this.gear = new GearView(this);
    this.trails = new SwingTrails(this);
  }

  /** Seconds he has lived through. It stands still when everything does but the one who knows how, see `trance.ts`. */
  clock = 0;

  get frozen() {
    const { trance } = this.game.match;
    const { index, state } = this.player;
    return trance !== null && trance.by !== index && state !== "adrift";
  }

  get lively() {
    const { y, state } = this.player;
    return y > 0.01 || state === "attack" || state === "win";
  }

  /** Which way he faces on screen. */
  get facing() {
    return (this.player.facing * this.game.mirror) as Facing;
  }

  get root(): THREE.Object3D {
    return this.view.model.root;
  }

  get bones() {
    return this.view.model.bones;
  }

  /** Makes a fighter ready to be picked. */
  async load(id: FighterId, library: ModelLibrary, onProgress?: (percent: number) => void) {
    if (this.views.has(id)) return;
    const source = await library.load(id, onProgress);
    if (this.views.has(id)) return;
    const model = dressModel(id, source, this.game.stage.scene, this);
    this.views.set(id, new FighterView(this, model));
  }

  has(id: FighterId) {
    return this.views.has(id);
  }

  /** Gives back what a fighter takes up. He must not be on the platform. */
  forget(id: FighterId) {
    this.views.get(id)?.model.dispose();
    this.views.delete(id);
  }

  /** Puts a loaded fighter on the platform. */
  enter(id: FighterId, outfit: OutfitId) {
    if (this.view) {
      this.view.model.root.visible = false;
      this.view.model.wardrobe.takeOff();
    }
    this.view = this.views.get(id)!;
    this.view.model.root.visible = true;
    this.gear.attachTo(this.bones.RightHand, this.player.fighter.grip);
    this.trails.dye(this.player.fighter.dye);
    this.dress(outfit);
  }

  leave() {
    if (!this.view) return;
    this.view.model.root.visible = false;
    this.view.model.wardrobe.takeOff();
    this.gear.hide();
  }

  dress(outfit: OutfitId) {
    this.outfit = outfit;
    this.view.model.wardrobe.wear(outfit);
  }

  /** @param alpha how far the screen is between two steps of the fight */
  update(seconds: number, alpha: number) {
    if (!this.frozen) this.clock += seconds;
    this.view.update(seconds, alpha);
    this.gear.update(seconds, alpha);
    this.view.model.wardrobe.update(seconds, this.facing, this.root.position.x);
    this.trails.update(seconds);
  }
}
