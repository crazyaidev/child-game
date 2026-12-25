import { expect, test } from "vitest";
import { pack, unpack } from "@/game/online/packets";
import { ACTIONS, bitsFor, turnRound } from "@/game/sim/input";
import { FIGHTER_IDS } from "@/game/data/fighters";
import { PADDED } from "@/game/data/gear";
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

test("both sides of the platform are equally good, whoever you are", () => {
  let first = 0;
  let rounds = 0;
  for (const host of FIGHTER_IDS) {
    for (const guest of FIGHTER_IDS) {
      for (let seed = 1; seed <= 6; seed++) {
        const random = new Random(seed);
        const match = new Match({ mode: "versus", level: 1, fighters: [host, guest], random });
        match.begin([]);
        // each pair of players plays twice, once from either side
        const seeds = [Math.ceil(seed / 2) * 3, Math.ceil(seed / 2) * 7 + 1];
        if (seed % 2) seeds.reverse();
        const mashers = seeds.map((one) => new Masher(one));
        while (match.phase !== "over") match.step(mashers.map((masher) => masher.next()));
        first += match.wins[0];
        rounds += match.wins[0] + match.wins[1];
      }
    }
  }
  expect(first / rounds).toBeGreaterThan(0.42);
  expect(first / rounds).toBeLessThan(0.58);
}, 60_000);

test("whoever meets the boy only hits with padded practice gear", () => {
  let hits = 0;
  const match = startMatch("versus", 3);
  const mashers = [new Masher(5), new Masher(6)];
  for (let step = 0; step < 12_000; step++) {
    match.step(mashers.map((masher) => masher.next()));
    for (const { state, move, hand } of match.players) {
      if (state !== "attack") continue;
      expect(PADDED).toContain(hand);
      expect(move!.usesGear || move!.around).toBeTruthy();
      hits++;
    }
  }
  expect(hits).toBeGreaterThan(1000);
});

test("on a mat that is turned round, left and right change places", () => {
  expect(turnRound(0b1)).toBe(0b10);
  expect(turnRound(0b10)).toBe(0b1);
  expect(turnRound(bitsFor(["left", "down"], ["left"]))).toBe(
    bitsFor(["right", "down"], ["right"]),
  );
  const others = bitsFor(ACTIONS.slice(2), ACTIONS.slice(2)) | (7 << (2 * ACTIONS.length));
  expect(turnRound(others)).toBe(others);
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
    inputs: [0, 0x1ffffff, 0x10203],
  };
  expect(unpack(pack(packet))).toEqual(packet);
  expect(unpack(new ArrayBuffer(3))).toBeNull();
  expect(unpack(pack(packet).slice(0, -1))).toBeNull();
});
