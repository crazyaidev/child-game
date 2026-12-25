import * as THREE from "three";
import { FIGHTERS } from "../data/fighters";
import { OUTFITS, type DyedMaterial } from "../data/outfits";
import type { Facing, FighterId, OutfitId } from "../types";
import { DyedSurface, SquashableHair } from "./dye";
import { makeGrownupOutfits } from "./grownup";
import { makeKidOutfits } from "./kid";
import { materialOf, Tailor, type Bones, type OutfitParts, type Wearer } from "./tailor";

/** Every outfit of one fighter, made to measure when his model has loaded. */
export class Wardrobe {
  private readonly parts: Partial<Record<OutfitId, OutfitParts>>;
  private readonly dyed = new Map<DyedMaterial, DyedSurface>();
  private readonly hair?: SquashableHair;
  /** The teddy badge on the kid's own hoodie. */
  private readonly badge: THREE.Object3D[] = [];
  private wearing: OutfitId | null = null;
  private facing: Facing = 1;

  constructor(
    scene: THREE.Scene,
    fighter: FighterId,
    meshes: readonly THREE.SkinnedMesh[],
    bones: Bones,
    wearer: Wearer,
  ) {
    const tailor = new Tailor(scene, fighter, meshes, bones, wearer);
    if (fighter === "grownup") makeGrownupOutfits(tailor);
    else makeKidOutfits(tailor);
    this.parts = tailor.parts;

    const { dyes } = FIGHTERS[fighter];
    for (const mesh of meshes) {
      const material = materialOf(mesh);
      const name = material.name as DyedMaterial;
      if (dyes.includes(name) && !this.dyed.has(name)) {
        this.dyed.set(name, new DyedSurface(material));
      }
      if (material.name === "BearBadge") this.badge.push(mesh);
      if (material.name === "Hair" && fighter === "grownup" && !this.hair) {
        this.hair = new SquashableHair(material, tailor.head.centre, 0.752);
      }
    }
  }

  wear(id: OutfitId) {
    if (this.wearing === id) return;
    this.takeOff();
    this.wearing = id;
    const outfit = OUTFITS[id];
    for (const [name, surface] of this.dyed) {
      surface.apply(outfit.dye?.[name], outfit.gloss?.[name]);
    }
    this.hair?.squash(outfit.hatPress ?? 0);
    for (const mesh of this.badge) mesh.visible = id === "bear";
    this.show(id, true);
  }

  /** Hides what the outfit adds to him. His own clothes keep their colours. */
  takeOff() {
    if (this.wearing) this.show(this.wearing, false);
    this.wearing = null;
  }

  private show(id: OutfitId, visible: boolean) {
    const parts = this.parts[id];
    if (!parts) return;
    for (const object of parts.objects) object.visible = visible;
    for (const cloth of parts.cloths) cloth.show(visible);
    for (const body of parts.soft) body.show(visible);
  }

  /** @param x where he stands; he turns round by mirroring, so his cape has to do the same */
  update(seconds: number, facing: Facing, x: number) {
    const parts = this.wearing && this.parts[this.wearing];
    if (!parts) return;
    if (this.facing !== facing) {
      this.facing = facing;
      for (const cloth of parts.cloths) cloth.mirror(x);
      for (const body of parts.soft) body.mirror();
    }
    for (const update of parts.updates) update(seconds);
  }
}
