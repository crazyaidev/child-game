import type { StageId } from "../types";
import { buildBamboo } from "./places/bamboo";
import { buildHall } from "./places/hall";
import { buildTemple } from "./places/temple";
import type { Place } from "./place";
import type { Stage } from "./stage";
import { forgetGrain } from "./surfaces";

const BUILD: Record<StageId, () => Place> = {
  temple: buildTemple,
  bamboo: buildBamboo,
  hall: buildHall,
};

/** The places to fight in. Each one is built the first time somebody fights there. */
export class Scenery {
  private readonly places = new Map<StageId, Place>();
  private here: StageId | null = null;
  private wind = 0;

  constructor(private readonly stage: Stage) {}

  get place(): Place | undefined {
    return this.here ? this.places.get(this.here) : undefined;
  }

  show(id: StageId) {
    if (this.here === id) return;
    if (this.place) this.place.group.visible = false;
    this.here = id;
    if (!this.places.has(id)) {
      const place = BUILD[id]();
      forgetGrain();
      this.places.set(id, place);
      this.stage.scene.add(place.group);
      place.move(0, 0, 0);
    }
    const { group, light } = this.place!;
    group.visible = true;
    this.stage.lightLike(light);
  }

  /** A hard hit sends a gust through the place. */
  stir(force: number) {
    this.wind = Math.max(this.wind, force);
  }

  /** @param calm for people who asked for less movement */
  draw(clock: number, seconds: number, calm: boolean) {
    this.wind *= Math.exp(-seconds * 2.6);
    if (!calm) this.place?.move(clock, this.wind, seconds);
  }
}
