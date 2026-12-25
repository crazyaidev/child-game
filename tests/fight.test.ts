import { describe, expect, test } from "vitest";
import { bitsFor } from "@/game/sim/input";
import { Match } from "@/game/sim/match";
import type { Player } from "@/game/sim/player";
import { Random } from "@/game/sim/random";
import type { Action, FighterId } from "@/game/types";

/** Two fighters in the middle of a round, this far apart. */
function spar(apart = 0.34, fighters: readonly FighterId[] = ["grownup", "grownup"]) {
  const match = new Match({ mode: "versus", level: 1, fighters, random: new Random(1) });
  match.begin([]);
  match.setPhase("fight");
  match.players.forEach((player, i) => {
    player.x = player.previousX = (i ? 0.5 : -0.5) * apart;
    player.go("stance");
  });
  const [left, right] = match.players;
  return { match, left, right };
}

type Held = readonly Action[];
/** Plays some steps. `pressed` goes down in the first of them, and stays down. */
function play(match: Match, steps: number, left: Held = [], pressed: Held = [], right: Held = []) {
  for (let step = 0; step < steps; step++) {
    const first = step === 0 ? pressed : [];
    match.step([bitsFor([...left, ...pressed], first), bitsFor(right)]);
  }
}
/** Plays until something is true, for two seconds at most. */
function until(match: Match, done: () => boolean, left: Held = [], right: Held = []) {
  for (let step = 0; step < 120 && !done(); step++) match.step([bitsFor(left), bitsFor(right)]);
  expect(done()).toBe(true);
}
const nameOf = (player: Player) => player.move?.name;

describe("commands", () => {
  test("a quarter turn ahead and a punch are the first special move", () => {
    const { match, left } = spar(1);
    play(match, 3, ["down"]);
    play(match, 3, ["down", "right"]);
    play(match, 2, ["right"]);
    play(match, 1, ["right"], ["lightPunch"]);
    expect(nameOf(left)).toBe("Haymaker");
  });

  test("whoever stands on the right draws it the other way", () => {
    const { match, right } = spar(1);
    const drawn: Held[] = [["down"], ["down"], ["down", "left"], ["down", "left"], ["left"]];
    for (const held of drawn) match.step([0, bitsFor(held)]);
    match.step([0, bitsFor(["left"], ["heavyPunch"])]);
    expect(nameOf(right)).toBe("Haymaker");
  });

  test("a quarter turn that takes too long is only a punch", () => {
    const { match, left } = spar(1);
    play(match, 3, ["down"]);
    play(match, 40, ["right"]);
    play(match, 1, ["right"], ["lightPunch"]);
    expect(nameOf(left)).toBe("Jab");
  });

  test("the special button does all three without drawing anything", () => {
    for (const [held, name] of [
      [[], "Haymaker"],
      [["right"], "Drop kick"],
      [["down"], "Sliding tackle"],
    ] as const) {
      const { match, left } = spar(1);
      play(match, 2, held);
      play(match, 1, held, ["special"]);
      expect(nameOf(left)).toBe(name);
    }
  });

  test("two taps are a dash", () => {
    const { match, left } = spar(1.2);
    const from = left.x;
    play(match, 3, ["right"]);
    play(match, 3);
    play(match, 2, ["right"]);
    expect(left.state).toBe("dash");
    play(match, 20);
    expect(left.x - from).toBeGreaterThan(0.3);
  });
});

describe("one hit after the other", () => {
  test("light, heavy, special and super move cut each other short once they touch", () => {
    const { match, left, right } = spar();
    left.power = 100;
    play(match, 1, [], ["lightPunch"]);
    until(match, () => left.hitsLanded > 0);
    play(match, 1, [], ["heavyPunch"]);
    until(match, () => nameOf(left) === "Overhand right");
    until(match, () => left.hitsLanded > 0);
    play(match, 1, [], ["special"]);
    until(match, () => nameOf(left) === "Haymaker");
    until(match, () => left.hitsLanded > 0);
    expect(left.combo).toBe(3);
    play(match, 1, [], ["super"]);
    until(match, () => nameOf(left) === "Everything he has");
    expect(left.power).toBe(0);
    expect(right.hp).toBeLessThan(80);
  });

  test("a punch that hits nothing can't be cut short", () => {
    const { match, left } = spar(1.4);
    play(match, 1, [], ["heavyPunch"]);
    play(match, 11);
    play(match, 1, [], ["special"]);
    play(match, 3);
    expect(nameOf(left)).toBe("Overhand right");
  });

  test("a hit in the middle of somebody's own attack hurts more", () => {
    const hurt = [false, true].map((attacks) => {
      const { match, left, right } = spar();
      const button = ["heavyKick"] as const;
      match.step([bitsFor([], ["heavyPunch"]), attacks ? bitsFor([], button) : 0]);
      until(match, () => left.hitsLanded > 0);
      return 100 - right.hp;
    });
    expect(hurt[1]).toBeGreaterThan(hurt[0]);
  });
});

describe("guarding", () => {
  /** What is left of somebody who holds these while the other one attacks. */
  function hpAfter(guard: Held, button: Action, held: Held = [], jumps = false) {
    const { match, left, right } = spar(jumps ? 0.9 : 0.34);
    if (jumps) {
      play(match, 1, ["right"], ["up"], guard);
      play(match, 21, ["right"], [], guard);
    } else play(match, 2, held, [], guard);
    play(match, 1, held, [button], guard);
    until(match, () => left.hitsLanded > 0, held, guard);
    return right.hp;
  }

  test("holding away from a punch guards it", () => {
    expect(hpAfter([], "heavyPunch")).toBeLessThan(100);
    expect(hpAfter(["right"], "heavyPunch")).toBe(100);
    expect(hpAfter(["left"], "heavyPunch")).toBeLessThan(100);
  });

  test("a low kick has to be guarded low", () => {
    expect(hpAfter(["right"], "heavyKick", ["down"])).toBeLessThan(100);
    expect(hpAfter(["right", "down"], "heavyKick", ["down"])).toBe(100);
  });

  test("a hit from the air has to be guarded standing", () => {
    expect(hpAfter(["right", "down"], "heavyKick", [], true)).toBeLessThan(100);
    expect(hpAfter(["right"], "heavyKick", [], true)).toBe(100);
  });

  test("a special move gets through a guard a little", () => {
    const { match, left, right } = spar();
    play(match, 2, ["down"], [], ["right", "down"]);
    play(match, 1, ["down"], ["special"], ["right", "down"]);
    until(match, () => left.hitsLanded > 0, [], ["right", "down"]);
    expect(right.hp).toBeLessThan(100);
    expect(right.hp).toBeGreaterThan(97);
  });
});

describe("throws", () => {
  test("a throw gets hold of somebody who guards", () => {
    const { match, left, right } = spar();
    play(match, 1, [], ["throw"], ["right"]);
    until(match, () => right.state === "held", [], ["right"]);
    until(match, () => right.state === "knock", [], ["right"]);
    expect(right.hp).toBeLessThan(92);
    expect(left.state).toBe("attack");
  });

  test("light punch and light kick together are a throw", () => {
    const { match, left } = spar();
    play(match, 1, [], ["lightPunch"]);
    play(match, 1, ["lightPunch"], ["lightKick"]);
    play(match, 1);
    expect(left.move?.grab).toBeDefined();
  });

  test("whoever grabs back in time gets out of it", () => {
    const { match, right } = spar();
    play(match, 1, [], ["throw"]);
    until(match, () => right.state === "held");
    match.step([0, bitsFor([], ["throw"])]);
    play(match, 12);
    expect(right.state).toBe("hit");
    expect(right.hp).toBe(100);
  });

  test("nobody throws somebody who is out of reach", () => {
    const { match, left, right } = spar(0.8);
    play(match, 1, [], ["throw"]);
    until(match, () => left.state === "stance");
    expect(right.hp).toBe(100);
  });
});

test("grown-ups fight with their bare hands, and everybody takes padded practice gear when the boy is in it", () => {
  expect(spar().match.padded).toBe(false);
  expect(spar().left.hand).toBe("bare");
  const { match, left, right } = spar(0.34, ["grownup", "kid"]);
  expect(match.padded).toBe(true);
  expect([left.hand, right.hand]).toEqual(["stick", "stick"]);
});

test("the clock counts down from 99, and whoever has more wind left wins", () => {
  const { match, left } = spar(1.2);
  expect(match.clock).toBe(99);
  left.hp = 60;
  match.timeLeft = 2;
  play(match, 3);
  expect(match.phase).toBe("point");
  expect(match.ending).toBe("time");
  expect(match.roundWinner).toBe(1);
});
