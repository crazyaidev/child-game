import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { listenToKeys } from "@/game/keyboard";
import { Combination } from "@/game/secret/combination";

let page: EventTarget;
let stopping: AbortController;

beforeEach(() => {
  page = new EventTarget();
  stopping = new AbortController();
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", new EventTarget());
  vi.stubGlobal("HTMLInputElement", class {});
});
afterEach(() => {
  stopping.abort();
  vi.unstubAllGlobals();
});

/**
 * Presses keys, and says what comes of it.
 *
 * @param left how often he can still do the technique that is on no list. It shows up as "!".
 */
function listen(combination: Combination | null, left = 1, playing = true) {
  const done: string[] = [];
  listenToKeys(
    {
      combination,
      trance: () => {
        if (left-- <= 0) return false;
        done.push("!");
        return true;
      },
      playing: () => playing,
      press: (action) => done.push(action),
      release: () => {},
      swap: () => done.push("swap"),
      swapReleased: () => {},
      toggleSound: () => {},
      escape: () => {},
      skip: () => done.push("skip"),
      leave: () => {},
      back: () => {},
    },
    stopping.signal,
  );
  return (keys: string, held: Partial<KeyboardEvent> = {}) => {
    done.length = 0;
    for (const letter of keys.split(" ")) {
      const event = new Event("keydown", { cancelable: true });
      page.dispatchEvent(Object.assign(event, { code: `Key${letter}`, repeat: false, ...held }));
    }
    return done.join(" ");
  };
}

const read = () => Combination.read("u i u");

test("the last key of the combination is no punch", () => {
  expect(listen(read())("U I U")).toBe("lightPunch heavyPunch !");
});

test("one can go on walking meanwhile, but not do anything else", () => {
  expect(listen(read())("U A I D U")).toBe("lightPunch left heavyPunch right !");
  stopping.abort();
  stopping = new AbortController();
  expect(listen(read())("U I Q U")).toBe("lightPunch heavyPunch swap lightPunch");
});

test("when it is over for this round, all of them are punches again", () => {
  const press = listen(read(), 1);
  expect(press("U I U")).toBe("lightPunch heavyPunch !");
  expect(press("U I U")).toBe("lightPunch heavyPunch lightPunch");
});

test("so they are for everybody else", () => {
  expect(listen(null)("U I U")).toBe("lightPunch heavyPunch lightPunch");
});

test("a key that is held down only counts once", () => {
  expect(listen(Combination.read("u u u"))("U U U", { repeat: true })).toBe("");
});

test("in a menu, and with Ctrl held down, it is nothing special", () => {
  expect(listen(read(), 1, false)("U I U")).toBe("skip skip skip");
  stopping.abort();
  stopping = new AbortController();
  expect(listen(read())("U I U", { ctrlKey: true })).toBe("");
});
