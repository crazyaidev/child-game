import type { ImpactId } from "../effects/impacts";
import type { ParticleOptions } from "../effects/particles";
import type { PictureId } from "../effects/pictures";
import type { SoundId } from "../sound";
import type { Tone } from "../types";

/**
 * What a fight wants you to see and hear. The fight only calls these: nothing they do changes how it goes on.
 * So an online match can go back a few steps and play them again without doing everything twice.
 */
export interface Effects {
  sound(id: SoundId): void;
  /** Sparks and a ring where a hit lands. */
  burst(x: number, y: number, count: number, big?: boolean): void;
  dust(x: number, count?: number, speed?: number): void;
  /** Splinters, when a wooden man is hit. */
  splinters(x: number, y: number, count: number): void;
  impact(id: ImpactId, x: number, y: number, count: number, tint?: string): void;
  emit(picture: PictureId, options: ParticleOptions): void;
  shake(amount: number): void;
  /** What stands around them stirs: leaves fly up, banners and lanterns swing. `force` runs from 0 to 1. */
  stir(force: number): void;
  /**
   * The small words at the side.
   *
   * @param to the player they are for
   */
  say(text: string, to: number, steps?: number): void;
  /** The big words in the middle. */
  announce(text: string, tone?: Tone, steps?: number): void;
  /** A super move begins: everything else goes dark for a moment. */
  spotlight(player: number, name: string): void;
  /** Everybody has moved, so their bodies can follow. */
  moved(): void;
}

const nothing = () => {};

/** For steps that nobody is meant to see. */
export const NO_EFFECTS: Effects = {
  sound: nothing,
  burst: nothing,
  dust: nothing,
  splinters: nothing,
  impact: nothing,
  emit: nothing,
  shake: nothing,
  stir: nothing,
  say: nothing,
  announce: nothing,
  spotlight: nothing,
  moved: nothing,
};
