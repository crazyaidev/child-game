import { expect, test } from "vitest";
import { Combination } from "@/game/secret/combination";
import { Gift, isProven } from "@/game/secret/gift";

let clock = 0;
/** Presses keys one after the other. Returns after how many of them the combination was complete, each time. */
function complete(combination: Combination, keys: string, pause = 200) {
  const at: number[] = [];
  keys.split(" ").forEach((letter, i) => {
    clock += pause;
    if (combination.press({ code: `Key${letter}`, timeStamp: clock })) at.push(i + 1);
  });
  clock += 5000;
  return at;
}

const read = () => Combination.read("x y z")!;

test("one key after the other, as often as he likes", () => {
  expect(complete(read(), "X Y Z")).toEqual([3]);
  expect(complete(read(), "X Y Z X Y Z")).toEqual([3, 6]);
});

test("only the last presses count", () => {
  expect(complete(read(), "Z Y X X Y X Y Z")).toEqual([8]);
  expect(complete(Combination.read("x y x")!, "X Y X Y X")).toEqual([3]);
});

test("the wrong order, another key in between or a long pause don't count", () => {
  expect(complete(read(), "X Z Y")).toEqual([]);
  expect(complete(read(), "X Y A Z")).toEqual([]);
  expect(complete(read(), "X Y Z", 1000)).toEqual([]);
});

test("what isn't a combination is refused", () => {
  for (const text of ["", "x", "x ", "x  y", "xy z", "shift+x y", "x escape"]) {
    expect(Combination.read(text)).toBeNull();
  }
});

test("nobody gets in with a code of his own, or with somebody else's signature", async () => {
  const own = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ]);
  const { d } = await crypto.subtle.exportKey("jwk", own.privateKey);
  const half = Buffer.from(d!, "base64url");
  const code = half.toString("base64url");
  for (const wrong of [code, code.slice(0, 20), "", "§$%"]) {
    expect(await Gift.from(wrong)).toBeNull();
  }

  const statement = new TextEncoder().encode("ticket host");
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    own.privateKey,
    statement,
  );
  expect(await isProven("ticket host", Buffer.from(signature).toString("base64url"))).toBe(false);
  expect(await isProven("ticket host", "")).toBe(false);
});
