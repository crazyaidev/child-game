import type { AnimationClip, Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { FIGHTERS } from "../data/fighters";
import type { FighterId } from "../types";

/** A fighter as he came from his file. He is never shown himself: every player gets a copy. */
export interface ModelSource {
  scene: Object3D;
  animations: AnimationClip[];
}

/** Downloads each fighter once, however often he is picked. */
export class ModelLibrary {
  private readonly models = new Map<FighterId, Promise<ModelSource>>();

  constructor(private readonly signal: AbortSignal) {}

  /** @param onProgress told how much has arrived, from 0 to 99 */
  load(id: FighterId, onProgress?: (percent: number) => void) {
    let model = this.models.get(id);
    if (!model) {
      model = this.fetch(id, onProgress);
      this.models.set(id, model);
      // so the next try starts again
      model.catch(() => this.models.delete(id));
    }
    return model;
  }

  private async fetch(id: FighterId, onProgress?: (percent: number) => void) {
    const { model, bytes } = FIGHTERS[id];
    const response = await fetch(model, { signal: this.signal });
    if (!response.ok || !response.body) throw new Error(`${response.status} for ${model}`);
    const reader = response.body.getReader();
    const parts: Uint8Array<ArrayBuffer>[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      received += value.length;
      onProgress?.(Math.min(99, Math.round((received / bytes) * 100)));
    }
    const data = await new Blob(parts).arrayBuffer();
    const { scene, animations } = await new GLTFLoader().parseAsync(data, "");
    this.signal.throwIfAborted();
    return { scene, animations };
  }
}
