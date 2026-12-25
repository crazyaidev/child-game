type State = Record<string, unknown>;

/** Moves, robots and levels never change, so frozen they can be shared instead of copied. */
export function freeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}

/** Copies everything that can change. */
function copy<T>(value: T): T {
  if (typeof value !== "object" || value === null || Object.isFrozen(value)) return value;
  if (Array.isArray(value)) return value.map(copy) as T;
  const copied: State = {};
  for (const key in value) copied[key] = copy(value[key]);
  return copied as T;
}

/**
 * Takes down how something is now, to go back to it later.
 *
 * @param constant fields that never change, or that are saved on their own
 */
export function saveState(object: object, constant: readonly string[]): State {
  const state: State = {};
  for (const [key, value] of Object.entries(object)) {
    if (!constant.includes(key)) state[key] = copy(value);
  }
  return state;
}

export function loadState(object: object, state: State) {
  for (const key in state) (object as State)[key] = copy(state[key]);
}

/** The same number for the same text. */
export function hash(text: string) {
  let sum = 2166136261;
  for (let i = 0; i < text.length; i++) sum = Math.imul(sum ^ text.charCodeAt(i), 16777619);
  return sum >>> 0;
}

export type { State };
