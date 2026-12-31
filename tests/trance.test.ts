import { expect, test } from "vitest";
import { FIGHTER_IDS } from "@/game/data/fighters";
import { askForTrance, bitsFor, stillHeld, turnRound, type InputBits } from "@/game/sim/input";
import { Match, type MatchOptions } from "@/game/sim/match";
import { Random } from "@/game/sim/random";
import { TRANCE, TRANCE_DAMAGE, TRANCE_SHARE } from "@/game/sim/trance";
import type { FighterId } from "@/game/types";

/** A match that has just begun, with the two next to each other. */
function duel(options: Partial<MatchOptions> = {}) {
  const match = new Match({
    mode: "versus",
    level: 1,
    fighters: ["fong", "hung"],
    random: new Random(5),
    gifted: [true, false],
    ...options,
  });
  match.begin([]);
  while (match.phase !== "fight") match.step([0, 0]);
  return match;
}

/** Plays on until something is the case. */
function until(match: Match, is: () => boolean, inputs: InputBits[] = [0, 0]) {
  for (let i = 0; i < 2000 && !is(); i++) match.step(inputs);
  expect(is()).toBe(true);
}

test("whoever knows it makes everything stand still, and the water takes nearly half", () => {
  const match = duel();
  const [by, other] = match.players;
  const { timeLeft } = match;
  match.step([askForTrance, 0]);
  expect(match.trance).toMatchObject({ by: 0, step: 0 });

  const before = other.frame;
  for (let i = 1; i < TRANCE.strike; i++) match.step([0, bitsFor(["left"], ["heavyPunch"])]);
  expect(other.hp).toBe(100);
  expect(other.frame).toBe(before);
  expect(by.move!.clip).toBe("Moon");

  until(match, () => match.trance!.step === TRANCE.top);
  expect(other.state).toBe("adrift");
  expect(other.y).toBeGreaterThan(0.4);
  until(match, () => !match.trance);
  expect(other.hp).toBe(100 - Math.round(TRANCE_DAMAGE * other.fighter.takes));
  expect(match.timeLeft).toBe(timeLeft);
  // he falls, and has forgotten what he pressed meanwhile
  expect(other.state).toBe("knock");
  expect(other.input.wish).toBeNull();
  until(match, () => by.state === "stance" && other.state === "stance");
});

test("somebody who only knows the keys can't do it", () => {
  const match = duel();
  for (let i = 0; i < 200; i++) match.step([0, askForTrance]);
  expect(match.trance).toBeNull();
  expect(match.players[0].hp).toBe(100);
});

test("it works once in a round, and again in the next", () => {
  const match = duel();
  const [, other] = match.players;
  const total = Math.round(TRANCE_DAMAGE * other.fighter.takes);
  expect(match.players.map((player) => player.hasTrance)).toEqual([true, false]);
  for (let i = 0; i < 1500; i++) match.step([askForTrance, 0]);
  expect(other.hp).toBe(100 - total);
  expect(match.players[0].hasTrance).toBe(false);

  other.hp = 5;
  match.players[0].reset(match.players[0].x);
  match.step([askForTrance, 0]);
  until(match, () => match.phase === "point");
  expect(match.trance).toBeNull();
  expect(match.wins).toEqual([1, 0]);
  until(match, () => match.phase === "fight");
  expect(match.players[0].hasTrance).toBe(true);
  match.step([askForTrance, 0]);
  expect(match.trance).not.toBeNull();
});

test("no guard helps, and no leap", () => {
  const damage = (bits: InputBits, steps: number) => {
    const match = duel();
    const [, other] = match.players;
    for (let i = 0; i < steps; i++) match.step([0, bits]);
    match.step([askForTrance, bits]);
    until(match, () => !match.trance, [0, bits]);
    return 100 - other.hp;
  };
  const plain = damage(0, 5);
  expect(damage(bitsFor(["right"]), 5)).toBe(plain);
  expect(damage(bitsFor(["right", "down"]), 5)).toBe(plain);
  expect(damage(bitsFor(["up"], ["up"]), 14)).toBe(plain);
});

test("it waits until he is on his feet, but not for ever", () => {
  const match = duel();
  const [by] = match.players;
  match.step([bitsFor(["up"], ["up"]), 0]);
  until(match, () => by.y > 0.1);
  match.step([askForTrance, 0]);
  expect(match.trance).toBeNull();
  until(match, () => match.trance !== null);
  expect(by.y).toBe(0);
});

test("both have room, wherever they stand, and nobody is moved off the mat", () => {
  for (const [a, b] of [
    [-2.5, -2.2],
    [2.5, 2.3],
    [0, 0.2],
    [-1.3, 1.3],
  ]) {
    const match = duel();
    const [by, other] = match.players;
    by.x = a;
    other.x = b;
    match.step([askForTrance, 0]);
    until(match, () => match.trance!.step > TRANCE.marks);
    expect(Math.abs(by.x - other.x)).toBeCloseTo(1.5);
    expect(Math.sign(other.x - by.x)).toBe(Math.sign(b - a));
    for (const { x } of [by, other]) expect(Math.abs(x)).toBeLessThanOrEqual(match.edge);
  }
});

test("everybody can do it, to everybody, and the boy is set down softly", () => {
  const pairs = FIGHTER_IDS.flatMap((a): [FighterId, FighterId][] => [
    [a, "kid"],
    ["kid", a],
    [a, "wusong"],
  ]);
  for (const fighters of pairs) {
    const match = duel({ fighters });
    const [, other] = match.players;
    match.step([askForTrance, 0]);
    until(match, () => match.trance!.step === TRANCE.release - 1);
    if (match.padded) expect(other.y).toBeLessThan(0.02);
    else expect(other.y).toBeGreaterThan(0.4);
    match.step([0, 0]);
    expect(other.state).toBe(match.padded ? "land" : "knock");
    expect(other.hp).toBeLessThan(70);
  }
});

test("a wooden man loses two fifths, and in training it always works", () => {
  const alone = (practice: boolean) => {
    const match = new Match({
      mode: "solo",
      level: 1,
      fighters: ["yim"],
      random: new Random(1),
      gifted: [true],
    });
    match.setUp(0, [["bare"]], { practice });
    match.setPhase("fight");
    return match;
  };
  const match = alone(false);
  const { maxHp } = match.robot!;
  match.step([askForTrance]);
  until(match, () => !match.trance);
  expect(match.robot!.hp).toBe(maxHp - Math.round(maxHp * TRANCE_SHARE));

  match.robot!.hp = 3;
  match.players[0].reset(match.players[0].x);
  match.step([askForTrance]);
  until(match, () => match.phase === "ko");

  const training = alone(true);
  for (let times = 0; times < 4; times++) {
    until(training, () => training.trance !== null, [askForTrance]);
    until(training, () => !training.trance);
    expect(training.robot!.hp).toBeGreaterThan(0);
  }
});

test("nobody has to guess it, and it is the same on both sides of the mat", () => {
  expect(stillHeld(askForTrance)).toBe(0);
  expect(turnRound(askForTrance)).toBe(askForTrance);
});
