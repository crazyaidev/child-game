import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { throwAway } from "../scene/parts";
import type { Bones, Wearer } from "../outfits/tailor";
import { Wardrobe } from "../outfits/wardrobe";
import type { FighterId } from "../types";
import type { ModelSource } from "./library";

interface Clip {
  action: THREE.AnimationAction;
  /** In seconds. */
  length: number;
  /** How much of it shows, while one clip fades into another. */
  weight: number;
}

/** A fighter's 3D model, with his skeleton, animations, faces and wardrobe. */
export interface FighterModel {
  id: FighterId;
  /** Stands on the mat, and is mirrored to turn him round. */
  root: THREE.Group;
  /** Inside it, turned towards his opponent or the camera. */
  figure: THREE.Object3D;
  bones: Bones;
  /** The meshes that can pull faces. */
  faces: THREE.Mesh[];
  mixer: THREE.AnimationMixer;
  clips: Record<string, Clip>;
  wardrobe: Wardrobe;
  /** Takes him out of the scene for good. */
  dispose(): void;
}

/** Makes a copy of a fighter that can move and dress on its own. Shapes and pictures are shared between copies. */
export function dressModel(
  id: FighterId,
  source: ModelSource,
  scene: THREE.Scene,
  wearer: Wearer,
): FighterModel {
  const figure = clone(source.scene);
  const root = new THREE.Group();
  root.visible = false;
  root.add(figure);
  scene.add(root);

  const bones: Bones = {};
  const faces: THREE.Mesh[] = [];
  const skins: THREE.SkinnedMesh[] = [];
  const materials = new Map<THREE.Material, THREE.Material>();
  figure.traverse((object) => {
    if (object instanceof THREE.Bone) bones[object.name] = object;
    if (!(object instanceof THREE.Mesh)) return;
    const shared = object.material as THREE.Material;
    if (!materials.has(shared)) materials.set(shared, shared.clone());
    const material = (object.material = materials.get(shared)!);
    const glass = material.name.includes("Lens");
    // where the thighs touch it is dark, and a wide stance would show that
    if (material.name === "Trousers" && material instanceof THREE.MeshStandardMaterial) {
      material.aoMapIntensity = 0.5;
    }
    object.castShadow = object.receiveShadow = !glass;
    object.frustumCulled = false;
    if (glass) {
      object.renderOrder = 2;
      material.depthWrite = false;
    }
    if (object.morphTargetInfluences) faces.push(object);
    if (object instanceof THREE.SkinnedMesh) skins.push(object);
  });

  const mixer = new THREE.AnimationMixer(figure);
  const clips: Record<string, Clip> = {};
  for (const animation of source.animations) {
    const action = mixer.clipAction(animation);
    action.play();
    action.paused = true;
    action.setEffectiveWeight(0);
    clips[animation.name] = { action, length: animation.duration, weight: 0 };
  }
  const wardrobe = new Wardrobe(scene, id, skins, bones, wearer);
  const dispose = () => {
    mixer.stopAllAction();
    mixer.uncacheRoot(figure);
    wardrobe.dispose();
    for (const { skeleton } of skins) skeleton.dispose();
    root.removeFromParent();
    throwAway(root);
  };
  return { id, root, figure, bones, faces, mixer, clips, wardrobe, dispose };
}
