import type { Move } from "../data/moves";
import type { Player } from "./player";
import type { Shot } from "./shots";

/** Whoever a player hits out at: a robot, or the other player in a toy fight. */
export interface Target {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  /** How tall he is right now. */
  readonly height: number;
  readonly halfWidth: number;
  /** The same for a swing. A bubble makes him wider. */
  readonly girth: number;
  /** Where a bubble floats to. */
  readonly middle: number;
  /** He sits in a bubble or a heap of foam already. */
  readonly trapped: boolean;
  /** Something thrown can hit him now. */
  readonly inTheWay: boolean;
  /** A bubble bursts on him instead of trapping him. */
  readonly burstsBubbles: boolean;
  /** @param shot what hit him, when it wasn't the player himself */
  takeHit(move: Move, by: Player, shot?: Shot): void;
  trap(shot: Shot): void;
}
