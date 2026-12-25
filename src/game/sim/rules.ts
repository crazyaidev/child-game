import { FIGHTERS } from "../data/fighters";
import { FOES } from "../data/foes";
import { GEAR } from "../data/gear";
import { LEVELS } from "../data/levels";
import { GROWNUP_MOVES, MOVES } from "../data/moves";
import { hash } from "./state";

/** Raise this when the code of the fight changes. Changes to the numbers in `data` are noticed without it. */
const VERSION = 1;

const builds = Object.values(FIGHTERS).map(({ tall, halfWidth, bodyWidth, stride }) => [
  tall,
  halfWidth,
  bodyWidth,
  stride,
]);

/** Two browsers can only play together when they have the same rules. After an update, one of them may not. */
export const RULES = hash(
  JSON.stringify([VERSION, builds, MOVES, GROWNUP_MOVES, FOES, LEVELS, GEAR]),
);
