import type { WebSocket } from "ws";
import {
  readIntroduction,
  type Introduction,
  type Notice,
  type Side,
} from "@/game/online/relay-words";
import { isLine, renewLine } from "./rooms";

/*
 * The way round, for two browsers that can't reach each other directly: each of them holds a line to this site, and
 * whatever one says, the other one hears. Nothing is read, and nothing is kept.
 *
 * The two only find each other in the same process. Nearly always both land in the same one, and a browser that finds
 * itself alone calls again until they do.
 */

const OPEN = 1;
/** How long somebody may take to say who he is, in milliseconds. */
const INTRODUCTION = 10_000;
/** A match sends sixty packets a second, and now and then a message. */
const MOST_PER_SECOND = 150;
const BURST = 600;
/** With this many bytes still on their way, another packet would only come too late. */
const FULL = 16_000;
/** The browser went to another page, or was closed. */
const GOING_AWAY = 1001;
/** A browser says something every second, or every minute when nobody looks at it. */
const DEAD_AFTER = 130_000;

/** Why the site hangs up. */
const HANGS_UP = {
  /** The same browser has a newer line. */
  replaced: 4000,
  stranger: 4004,
  tooMuch: 4008,
} as const;

type Line = Partial<Record<Side, WebSocket>>;

// it hangs on the global object, so it is there only once however the routes are bundled
const shared = globalThis as { relayLines?: Map<string, Line> };
const lines = (shared.relayLines ??= new Map());

const tell = (socket: WebSocket, notice: Notice) => socket.send(JSON.stringify(notice));

/** @param deadline when this function has to stop, if anybody knows */
export function welcome(socket: WebSocket, deadline?: Date) {
  const patience = setTimeout(() => socket.close(HANGS_UP.stranger), INTRODUCTION);
  // a broken line closes by itself
  socket.on("error", () => {});
  socket.once("close", () => clearTimeout(patience));
  socket.once("message", async (data) => {
    clearTimeout(patience);
    const introduction = readIntroduction(String(data));
    if (!introduction || !(await isLine(introduction.ticket))) {
      socket.close(HANGS_UP.stranger);
      return;
    }
    connect(socket, introduction, deadline);
  });
}

function connect(socket: WebSocket, { ticket, side }: Introduction, deadline?: Date) {
  if (socket.readyState !== OPEN) return;
  void renewLine(ticket);
  const line: Line = lines.get(ticket) ?? {};
  lines.set(ticket, line);
  const other: Side = side === "host" ? "guest" : "host";
  const before = line[side];
  line[side] = socket;
  before?.close(HANGS_UP.replaced);

  const since = Date.now();
  let last = since;
  let count = 0;
  const watch = setInterval(() => {
    if (Date.now() - last > DEAD_AFTER) socket.terminate();
  }, 30_000);
  socket.on("message", (data, isBinary) => {
    last = Date.now();
    if (++count > BURST + (MOST_PER_SECOND * (last - since)) / 1000) {
      socket.close(HANGS_UP.tooMuch);
      return;
    }
    const to = line[other];
    if (to?.readyState !== OPEN || (isBinary && to.bufferedAmount > FULL)) return;
    to.send(data, { binary: isBinary });
  });
  socket.once("close", (code) => {
    clearInterval(watch);
    if (line[side] !== socket) return;
    delete line[side];
    if (line[other]) tell(line[other], { relay: code === GOING_AWAY ? "left" : "alone" });
    else lines.delete(ticket);
  });

  const hangsUpIn = deadline && Math.max(0, deadline.getTime() - since);
  tell(socket, { relay: line[other] ? "together" : "alone", hangsUpIn });
  if (line[other]) tell(line[other], { relay: "together" });
}
