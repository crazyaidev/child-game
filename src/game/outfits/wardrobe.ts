import * as THREE from "three";
import { FIGHTERS, isMaster } from "../data/fighters";
import { OUTFITS, type DyedMaterial } from "../data/outfits";
import { throwAway } from "../scene/parts";
import type { Facing, FighterId, OutfitId } from "../types";
import { DyedSurface, RedyedSurface, SquashableHair } from "./dye";
import { makeGrownupOutfits } from "./grownup";
import { makeKidOutfits } from "./kid";
import { materialOf, Tailor, type Bones, type OutfitParts, type Wearer } from "./tailor";

/** The materials that change when a master puts on the second dye. */
const CLOTH = ["Robe", "Trousers", "Headwear", "Shoes"];

/** Every outfit of one fighter, made to measure when the model has loaded. */
export class Wardrobe {
  private readonly parts: Partial<Record<OutfitId, OutfitParts>> = {};
  private readonly redyed: RedyedSurface[] = [];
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
    if (isMaster(fighter)) {
      const cloth = new Set(meshes.map(materialOf).filter(({ name }) => CLOTH.includes(name)));
      this.redyed = [...cloth].map((material) => new RedyedSurface(material));
      return;
    }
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
    for (const surface of this.redyed) surface.apply(outfit.redye);
    this.hair?.squash(outfit.hatPress ?? 0);
    for (const mesh of this.badge) mesh.visible = id === "bear";
    this.show(id, true);
  }

  /** Hides what the outfit adds. The clothes underneath keep their colours. */
  takeOff() {
    if (this.wearing) this.show(this.wearing, false);
    this.wearing = null;
  }

  /** What he wears now, as far as it isn't part of the model: some of it hangs in the scene by itself, and swings. */
  get extras(): THREE.Object3D[] {
    const parts = this.wearing && this.parts[this.wearing];
    if (!parts) return [];
    const { objects, cloths, soft } = parts;
    return [...objects, ...cloths.map(({ mesh }) => mesh), ...soft.flatMap(({ meshes }) => meshes)];
  }

  /** Throws everything away that isn't part of the model itself. */
  dispose() {
    for (const { objects, cloths, soft } of Object.values(this.parts)) {
      for (const object of objects) {
        object.removeFromParent();
        throwAway(object);
      }
      for (const cloth of cloths) cloth.dispose();
      for (const body of soft) body.dispose();
    }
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
