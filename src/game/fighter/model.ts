import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { FIGHTERS } from "../data/fighters";
import type { Bones, Wearer } from "../outfits/tailor";
import { Wardrobe } from "../outfits/wardrobe";
import type { FighterId } from "../types";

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
  /** Inside it, turned towards the robot or the camera. */
  figure: THREE.Object3D;
  bones: Bones;
  /** The meshes that can pull faces. */
  faces: THREE.Mesh[];
  mixer: THREE.AnimationMixer;
  clips: Record<string, Clip>;
  wardrobe: Wardrobe;
}

/** @param onProgress told how much has arrived, from 0 to 99 */
export async function loadFighter(
  id: FighterId,
  scene: THREE.Scene,
  wearer: Wearer,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<FighterModel> {
  const { model, bytes } = FIGHTERS[id];
  const data = await download(model, bytes, onProgress, signal);
  const gltf = await new GLTFLoader().parseAsync(data, "");
  signal.throwIfAborted();

  const root = new THREE.Group();
  root.visible = false;
  root.add(gltf.scene);
  scene.add(root);

  const bones: Bones = {};
  const faces: THREE.Mesh[] = [];
  const skins: THREE.SkinnedMesh[] = [];
  gltf.scene.traverse((object) => {
    if (object instanceof THREE.Bone) bones[object.name] = object;
    if (!(object instanceof THREE.Mesh)) return;
    const material = object.material as THREE.Material;
    const glass = material.name.includes("Lens");
    object.castShadow = object.receiveShadow = !glass;
    object.frustumCulled = false;
    if (glass) {
      object.renderOrder = 2;
      material.depthWrite = false;
    }
    if (object.morphTargetInfluences) faces.push(object);
    if (object instanceof THREE.SkinnedMesh) skins.push(object);
  });

  const mixer = new THREE.AnimationMixer(gltf.scene);
  const clips: Record<string, Clip> = {};
  for (const animation of gltf.animations) {
    const action = mixer.clipAction(animation);
    action.play();
    action.paused = true;
    action.setEffectiveWeight(0);
    clips[animation.name] = { action, length: animation.duration, weight: 0 };
  }
  const wardrobe = new Wardrobe(scene, id, skins, bones, wearer);
  return { id, root, figure: gltf.scene, bones, faces, mixer, clips, wardrobe };
}

async function download(
  url: string,
  bytes: number,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
) {
  const response = await fetch(url, { signal });
  if (!response.ok || !response.body) throw new Error(`${response.status} for ${url}`);
  const reader = response.body.getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    received += value.length;
    onProgress(Math.min(99, Math.round((received / bytes) * 100)));
  }
  return new Blob(parts).arrayBuffer();
}
