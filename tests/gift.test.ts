import { expect, test } from "vitest";
import { Combination } from "@/game/secret/combination";
import { Gift, isProven } from "@/game/secret/gift";

let clock = 0;
/** Presses a key, together with whatever is held down. */
function press(code: string, held: Partial<KeyboardEvent> = {}) {
  clock += 100;
  const key = code.replace("Key", "").replace("Left", "");
  return { code, key, repeat: false, timeStamp: clock, ...held } as KeyboardEvent;
}
const shift = { shiftKey: true };
const ctrl = { ctrlKey: true };

const read = () => Combination.read("shift+x ctrl+y")!;

test("one stroke after the other", () => {
  const combination = read();
  expect(combination.press(press("ShiftLeft", shift))).toBe(false);
  expect(combination.press(press("KeyX", shift))).toBe(false);
  combination.release(press("KeyX", shift));
  combination.release(press("ShiftLeft"));
  expect(combination.press(press("ControlLeft", ctrl))).toBe(false);
  expect(combination.press(press("KeyY", ctrl))).toBe(true);
  // and then from the beginning
  expect(combination.press(press("KeyY", ctrl))).toBe(false);
});

test("in a hurry, the letter may come first, and everything may be held at once", () => {
  const combination = read();
  expect(combination.press(press("KeyX"))).toBe(false);
  expect(combination.press(press("ShiftLeft", shift))).toBe(false);
  expect(combination.press(press("KeyY", shift))).toBe(false);
  expect(combination.press(press("ControlLeft", { ...shift, ...ctrl }))).toBe(true);
});

test("the wrong order, other keys or a long pause don't count", () => {
  const combination = read();
  expect(combination.press(press("KeyY", ctrl))).toBe(false);
  combination.release(press("KeyY"));
  expect(combination.press(press("KeyX", shift))).toBe(false);
  combination.release(press("KeyX"));
  expect(combination.press(press("KeyX", ctrl))).toBe(false);
  expect(combination.press(press("KeyY"))).toBe(false);
  combination.release(press("KeyY"));
  clock += 5000;
  expect(combination.press(press("KeyY", ctrl))).toBe(false);
});

test("a key that is held down only counts once", () => {
  const combination = read();
  combination.press(press("KeyX", shift));
  expect(combination.press(press("KeyY", { ...ctrl, repeat: true }))).toBe(false);
});

test("letters count wherever they are on a keyboard", () => {
  const combination = read();
  combination.press(press("KeyQ", { ...shift, key: "X" }));
  expect(combination.press(press("KeyZ", { ...ctrl, key: "y" }))).toBe(true);
});

test("only the second stroke would do something in the browser", () => {
  const combination = read();
  expect(combination.owns(press("KeyY", ctrl))).toBe(true);
  expect(combination.owns(press("KeyY"))).toBe(false);
  expect(combination.owns(press("KeyX", shift))).toBe(false);
});

test("what isn't a combination is refused", () => {
  for (const text of ["", "x", "shift+", "shift+x ctrl+", "ctrl+escape"]) {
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
  const code = Buffer.concat([half, Buffer.from("shift+x ctrl+y")]).toString("base64url");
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
