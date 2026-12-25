import { FIGHTERS, MASTER_IDS } from "./data/fighters";
import type { Save } from "./save";
import type { MasterId } from "./types";

/* The way through the eight masters. */

/** Waits for whoever carries the seals of all the others. */
export const LAST_MASTER = MASTER_IDS[MASTER_IDS.length - 1];

export const sealsOf = (save: Save) => MASTER_IDS.filter((id) => id in save.seals);

/** The last master only fights those who have beaten the other seven. */
export const receives = (save: Save, id: MasterId) =>
  id !== LAST_MASTER ||
  sealsOf(save).filter((sealed) => sealed !== id).length === MASTER_IDS.length - 1;

/** Whom to challenge next: the first one who hasn't given his seal yet. */
export const nextMaster = (save: Save) => MASTER_IDS.find((id) => !(id in save.seals)) ?? null;

/** Credits for beating a master. The later he comes, the more. */
export const wageFor = (id: MasterId) =>
  70 + 12 * MASTER_IDS.indexOf(id) + (id === LAST_MASTER ? 46 : 0);

/** The two characters on a master's seal: the end of the name, as friends would use it. */
export const sealText = (id: MasterId) => [...FIGHTERS[id].chinese].slice(-2).join("");
