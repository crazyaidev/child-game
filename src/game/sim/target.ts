import type { Move } from "../data/moves";
import type { Player } from "./player";
import type { Shot } from "./shots";

/** Whoever a player hits out at: a wooden man, or the other player. */
export interface Target {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  /** How tall he is right now. */
  readonly height: number;
  readonly halfWidth: number;
  /** The same for a swing. A heap of foam makes him wider. */
  readonly girth: number;
  /** Where a puff of foam floats to. */
  readonly middle: number;
  /** He sits in a heap of foam already. */
  readonly buried?: boolean;
  /** Something thrown can hit him now. */
  readonly inTheWay: boolean;
  /** Foam doesn’t stick to him now. */
  readonly shakesOffFoam?: boolean;
  /** @param shot what hit him, when it wasn't the player himself */
  takeHit(move: Move, by: Player, shot?: Shot): void;
  /** Only wooden men get buried in foam. */
  bury?(shot: Shot): void;
  /** Somebody can take hold of him now, to throw him. */
  readonly graspable: boolean;
  seize(by: Player): void;
  /** He goes wherever he is carried. @param tilt how far he is tipped over, in turns */
  carry(x: number, y: number, tilt: number): void;
  /** The end of the throw. */
  letFly(move: Move, by: Player): void;

  /** Already beaten. */
  readonly out: boolean;
  /** The water carries him, see `trance.ts`. @param lifted off his feet */
  float(x: number, y: number, lifted: boolean): void;
  /** What the water takes from him in this step. */
  drain(step: number, by: Player): void;
  /** The water lets go of him. @param softly he has been set down already */
  drop(by: Player, softly: boolean): void;
}
