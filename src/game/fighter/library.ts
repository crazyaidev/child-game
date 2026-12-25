import { throwAway } from "../scene/parts";
import type { AnimationClip, Object3D } from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { FIGHTERS } from "../data/fighters";
import type { FighterId } from "../types";

/** A fighter as he came from his file. He is never shown himself: every player gets a copy. */
export interface ModelSource {
  scene: Object3D;
  animations: AnimationClip[];
}

type OnProgress = (percent: number) => void;

interface Entry {
  model: Promise<ModelSource>;
  /** How much has arrived, from 0 to 99, and who wants to know. */
  percent: number;
  listeners: Set<OnProgress>;
  here: boolean;
}

/** Downloads each fighter once, however often he is picked, and forgets him when he is told to. */
export class ModelLibrary {
  private readonly entries = new Map<FighterId, Entry>();

  constructor(private readonly signal: AbortSignal) {}

  /** Everybody who has arrived. */
  get loaded() {
    return [...this.entries].filter(([, { here }]) => here).map(([id]) => id);
  }

  /** @param onProgress told how much has arrived, from 0 to 99 */
  load(id: FighterId, onProgress?: OnProgress) {
    let entry = this.entries.get(id);
    if (!entry) {
      const listeners = new Set<OnProgress>();
      const made: Entry = { model: this.fetch(id), percent: 0, listeners, here: false };
      entry = made;
      this.entries.set(id, made);
      made.model.then(
        () => (made.here = true),
        // so the next try starts again
        () => this.entries.delete(id),
      );
    }
    if (onProgress && !entry.here) {
      entry.listeners.add(onProgress);
      onProgress(entry.percent);
    }
    return entry.model;
  }

  /** Gives back the memory he takes. The next time he comes out of the browser's cache. */
  forget(id: FighterId) {
    const entry = this.entries.get(id);
    if (!entry?.here) return;
    this.entries.delete(id);
    void entry.model.then(({ scene }) => throwAway(scene));
  }

  private tell(id: FighterId, percent: number) {
    const entry = this.entries.get(id);
    if (!entry || entry.percent === percent) return;
    entry.percent = percent;
    for (const listener of entry.listeners) listener(percent);
  }

  private async fetch(id: FighterId) {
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
      this.tell(id, Math.min(99, Math.round((received / bytes) * 100)));
    }
    const data = await new Blob(parts).arrayBuffer();
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const { scene, animations } = await loader.parseAsync(data, "");
    this.signal.throwIfAborted();
    return { scene, animations };
  }
}
