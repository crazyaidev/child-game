import { expect, test } from "vitest";
import { cleanName, readMessage } from "@/game/online/messages";
import { cleanCode } from "@/game/online/rooms";

const seat = {
  name: "Mia",
  fighter: "kid",
  outfit: "hero",
  gear: ["pillow", "noodle"],
  ready: true,
  away: false,
  loaded: ["kid", "grownup"],
};
const start = {
  match: 1,
  seed: 5,
  mode: "team",
  level: 2,
  round: 0,
  wins: [0, 0],
  players: [seat, { ...seat, fighter: "grownup", outfit: "tee", gear: ["bat"] }],
};

test("messages that make sense are read as they are", () => {
  expect(readMessage({ type: "seat", seat })).toEqual({ type: "seat", seat });
  expect(readMessage({ type: "settings", settings: { mode: "versus", level: 0 } })).toEqual({
    type: "settings",
    settings: { mode: "versus", level: 0 },
  });
  expect(readMessage({ type: "start", start })).toMatchObject({
    type: "start",
    start: { seed: 5 },
  });
});

test("whatever doesn't make sense is corrected or ignored", () => {
  expect(readMessage(null)).toBeNull();
  expect(readMessage({ type: "constructor" })).toBeNull();
  expect(readMessage({ type: "seat", seat: { ...seat, fighter: "toString" } })).toBeNull();
  expect(readMessage({ type: "start", start: { ...start, level: 9 } })).toBeNull();
  expect(readMessage({ type: "start", start: { ...start, players: [seat] } })).toBeNull();
  expect(readMessage({ type: "start", start: { ...start, seed: -1 } })).toBeNull();

  // somebody else's clothes, a tool the kid can't have, and far too much of everything
  const strange = { ...seat, outfit: "slugger", gear: ["bat", "pillow", "pillow", "__proto__"] };
  expect(readMessage({ type: "seat", seat: strange })).toMatchObject({
    seat: { outfit: "bear", gear: ["pillow"] },
  });
});

test("names and codes are cleaned up", () => {
  expect(cleanName("  Mia\n\u202eJones the third")).toBe("Mia Jones th");
  expect(cleanCode("bkt-rw")).toBe("BKTRW");
  expect(cleanCode("aeiou bcdfghj")).toBe("BCDFG");
});
