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
  /** Stars and a ring where a hit lands. */
  burst(x: number, y: number, count: number, big?: boolean): void;
  dust(x: number, count?: number, speed?: number): void;
  /** Nuts and chips of paint, when a robot is hit. */
  nuts(x: number, y: number, count: number): void;
  impact(id: ImpactId, x: number, y: number, count: number, tint?: string): void;
  emit(picture: PictureId, options: ParticleOptions): void;
  /** A comic word in a star. */
  word(text: string, options: ParticleOptions): void;
  shake(amount: number): void;
  /** The crowd hops. `joy` runs from 0 to 1. */
  cheer(joy: number): void;
  /**
   * The small words at the side.
   *
   * @param to the player they are for
   */
  say(text: string, to: number, steps?: number): void;
  /** The big words in the middle. */
  announce(text: string, tone?: Tone, steps?: number): void;
  /** Everybody has moved, so their bodies can follow. */
  moved(): void;
}

const nothing = () => {};

/** For steps that nobody is meant to see. */
export const NO_EFFECTS: Effects = {
  sound: nothing,
  burst: nothing,
  dust: nothing,
  nuts: nothing,
  impact: nothing,
  emit: nothing,
  word: nothing,
  shake: nothing,
  cheer: nothing,
  say: nothing,
  announce: nothing,
  moved: nothing,
};
