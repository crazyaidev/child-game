import { FIGHTERS } from "../data/fighters";
import { FOES } from "../data/foes";
import { GEAR } from "../data/gear";
import { GEAR_MOVES } from "../data/gear-moves";
import { LEVELS } from "../data/levels";
import { hash } from "./state";

/** Raise this when the code of the fight changes. Changes to the numbers in `data` are noticed without it. */
const VERSION = 3;

const fighters = Object.values(FIGHTERS).map(
  ({ tall, halfWidth, bodyWidth, stride, walk, dash, jump, takes, swings, skills }) => [
    [tall, halfWidth, bodyWidth, stride],
    [walk, dash, jump, takes, swings.reach, swings.height],
    skills,
  ],
);

/** Two browsers can only play together when they have the same rules. After an update, one of them may not. */
export const RULES = hash(JSON.stringify([VERSION, fighters, GEAR_MOVES, FOES, LEVELS, GEAR]));
