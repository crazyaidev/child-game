import { expect, test } from "vitest";
import { pack, unpack } from "@/game/online/packets";
import { turnRound } from "@/game/sim/input";
import { FIGHTER_IDS } from "@/game/data/fighters";
import { SOFT_TOYS } from "@/game/data/gear";
import { GROWNUP_MOVES, MOVES } from "@/game/data/moves";
import { Match } from "@/game/sim/match";
import { Random } from "@/game/sim/random";
import { Masher, startMatch } from "./helpers";

test("going back in time and on again changes nothing", () => {
  for (const mode of ["versus", "team"] as const) {
    const [straight, back] = [startMatch(mode, 7), startMatch(mode, 7)];
    const mashers = [new Masher(1), new Masher(2)];
    const inputs = Array.from({ length: 4000 }, () => mashers.map((masher) => masher.next()));
    for (const input of inputs) straight.step(input);
    for (let i = 0; i < inputs.length; i += 10) {
      const before = back.save();
      for (const [a, b] of inputs.slice(i, i + 10)) back.step([b, a]);
      back.load(before);
      for (const input of inputs.slice(i, i + 10)) back.step(input);
    }
    expect(back.checksum()).toBe(straight.checksum());
  }
});

test("both places in a toy fight are equally good, whoever you are", () => {
  let first = 0;
  let rounds = 0;
  for (const host of FIGHTER_IDS) {
    for (const guest of FIGHTER_IDS) {
      for (let seed = 1; seed <= 40; seed++) {
        const random = new Random(seed);
        const match = new Match({ mode: "versus", level: 1, fighters: [host, guest], random });
        match.begin([]);
        const mashers = [new Masher(seed * 3), new Masher(seed * 7 + 1)];
        while (match.phase !== "over") match.step(mashers.map((masher) => masher.next()));
        first += match.wins[0];
        rounds += match.wins[0] + match.wins[1];
      }
    }
  }
  expect(first / rounds).toBeGreaterThan(0.42);
  expect(first / rounds).toBeLessThan(0.58);
});

const BARE_HANDED = [
  "jab",
  "cross",
  "upper",
  "low",
  "kick",
  "spin",
  "sweep",
  "fly",
  "hammer",
] as const;

test("friends only ever hit each other with soft toys", () => {
  const punchesAndKicks = BARE_HANDED.flatMap((id) => [MOVES[id], GROWNUP_MOVES[id]]);
  let hits = 0;
  const match = startMatch("versus", 3);
  const mashers = [new Masher(5), new Masher(6)];
  for (let step = 0; step < 12_000; step++) {
    match.step(mashers.map((masher) => masher.next()));
    for (const { state, move, hand } of match.players) {
      if (state !== "attack") continue;
      expect(SOFT_TOYS).toContain(hand);
      expect(punchesAndKicks).not.toContain(move);
      hits++;
    }
  }
  expect(hits).toBeGreaterThan(1000);
});

test("on a mat that is turned round, left and right change places", () => {
  expect(turnRound(0b1)).toBe(0b10);
  expect(turnRound(0b10)).toBe(0b1);
  expect(turnRound(0b1_0000_0001)).toBe(0b10_0000_0010);
  expect(turnRound(0b111_1111_1100_1111_1100)).toBe(0b111_1111_1100_1111_1100);
});

test("a packet arrives as it was sent", () => {
  const packet = {
    match: 3,
    now: 4242,
    heard: -1,
    lead: -1.5,
    checkStep: 4199,
    checkSum: 0xfedcba98,
    first: 4200,
    inputs: [0, 0x7ffff, 0x10203],
  };
  expect(unpack(pack(packet))).toEqual(packet);
  expect(unpack(new ArrayBuffer(3))).toBeNull();
  expect(unpack(pack(packet).slice(0, -1))).toBeNull();
});
