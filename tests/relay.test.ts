import { EventEmitter } from "node:events";
import { beforeEach, expect, test, vi } from "vitest";
import type { WebSocket } from "ws";
import { readNotice, type Side } from "@/game/online/relay-words";
import { welcome } from "@/server/relay";
import { leaveOffer } from "@/server/rooms";

/** One browser's line, seen from the site. */
class Line extends EventEmitter {
  readyState = 1;
  bufferedAmount = 0;
  /** Everything the browser hears. */
  readonly heard: unknown[] = [];
  closedWith: number | null = null;

  send(data: unknown) {
    this.heard.push(data instanceof Buffer ? [...data] : data);
  }

  close(code = 1005) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.closedWith = code;
    this.emit("close", code);
  }

  terminate() {
    this.close(1006);
  }

  /** The browser says something. */
  say(data: string | Buffer) {
    this.emit("message", data, typeof data !== "string");
  }

  get notices() {
    return this.heard.flatMap((data) => (typeof data === "string" ? (readNotice(data) ?? []) : []));
  }
}

let ticket = "";
beforeEach(async () => {
  ticket = await leaveOffer("BCDFG", "v=0 m=application");
});

async function call(side: Side, own = ticket, deadline?: Date) {
  const line = new Line();
  welcome(line as unknown as WebSocket, deadline);
  line.say(JSON.stringify({ ticket: own, side }));
  await vi.waitFor(() => expect(line.heard.length > 0 || line.closedWith !== null).toBe(true));
  return line;
}

test("what one browser says, the other one hears", async () => {
  const host = await call("host");
  expect(host.notices).toEqual([{ relay: "alone" }]);
  const guest = await call("guest");
  expect(guest.notices).toEqual([{ relay: "together" }]);
  expect(host.notices.at(-1)).toEqual({ relay: "together" });

  guest.say("hello");
  host.say(Buffer.from([1, 2, 3]));
  expect(host.heard.at(-1)).toBe("hello");
  expect(guest.heard.at(-1)).toEqual([1, 2, 3]);
});

test("nobody gets in without a ticket, or hears another match", async () => {
  expect((await call("guest", "made up")).closedWith).toBe(4004);
  const host = await call("host");
  const other = await leaveOffer("BCDFG", "v=0 m=application");
  const stranger = await call("guest", other);
  expect(stranger.notices).toEqual([{ relay: "alone" }]);
  stranger.say("hello");
  expect(host.notices).toEqual([{ relay: "alone" }]);
  expect(host.heard).toHaveLength(1);
});

test("a new line takes the place of the old one", async () => {
  const host = await call("host");
  const old = await call("guest");
  const young = await call("guest");
  expect(old.closedWith).toBe(4000);
  expect(young.notices).toEqual([{ relay: "together" }]);
  host.say("still there?");
  expect(young.heard.at(-1)).toBe("still there?");
  expect(host.notices.at(-1)).toEqual({ relay: "together" });
});

test("the other one learns whether a line broke or somebody has left", async () => {
  const host = await call("host");
  (await call("guest")).close(1006);
  expect(host.notices.at(-1)).toEqual({ relay: "alone" });
  (await call("guest")).close(1001);
  expect(host.notices.at(-1)).toEqual({ relay: "left" });
});

test("it says when it has to hang up", async () => {
  const host = await call("host", ticket, new Date(Date.now() + 60_000));
  const [{ hangsUpIn }] = host.notices;
  expect(hangsUpIn).toBeGreaterThan(59_000);
  expect(hangsUpIn).toBeLessThanOrEqual(60_000);
});

test("nobody can flood it", async () => {
  const host = await call("host");
  for (let i = 0; i < 2000; i++) host.say(Buffer.alloc(40));
  expect(host.closedWith).toBe(4008);
});
