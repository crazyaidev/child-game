import { readNotice, type Introduction } from "./relay-words";

/** Look after the lines this often, in milliseconds. */
const LOOK_EVERY = 500;
/** Somebody who is alone on his line for this long tries another one. */
const ALONE_FOR = 1200;
/** While a line still works, a second one is laid no more often than this. */
const DOUBT_EVERY = 3600;
/** The most lines at once. Only one is used. */
const MOST_LINES = 6;
/** After this many lines in a row that never got through to the site, it stops trying. */
const MOST_FAILURES = 6;
/** A new line is laid this long before the site has to hang up. */
const HEAD_START = 25_000;
/** Sites hang up after five minutes, unless they say something else. */
const USUAL_LIFE = 300_000;
/** With this many bytes still waiting, another packet would only come too late. */
const FULL = 6000;

interface Line {
  socket: WebSocket;
  /** When it was laid, and when the site will hang up. */
  since: number;
  until: number;
  /** The site has answered. */
  answered: boolean;
  /** The other browser is at the other end. */
  together: boolean;
}

interface Listener {
  onText(text: string): void;
  onData(data: ArrayBuffer): void;
  /** The way has just become free, or it is blocked again. */
  onChange(): void;
  /** The other one has closed the page. */
  onLeft(): void;
}

/**
 * The way round, when two browsers can't reach each other directly: both call the site, and it passes on what they say.
 *
 * A site can run in several copies that don't know of each other, and it hangs up after some minutes. So the guest
 * calls again while he is alone, and keeps his other lines, until he reaches the copy where the host is. And before
 * the site hangs up, both lay a new line. Whoever plays notices nothing of that.
 */
export class Detour {
  private readonly lines = new Set<Line>();
  private readonly timer: number;
  private failures = 0;
  private closed = false;

  constructor(
    private readonly introduction: Introduction,
    private readonly listener: Listener,
  ) {
    this.timer = window.setInterval(this.look, LOOK_EVERY);
    this.lay();
  }

  /** The newest line with the other browser at its end. */
  private get through() {
    let newest: Line | null = null;
    for (const line of this.lines) {
      if (line.together && line.socket.readyState === WebSocket.OPEN) newest = line;
    }
    return newest;
  }

  get works() {
    return this.through !== null;
  }

  /** @returns whether it is on its way */
  send(data: string | ArrayBuffer) {
    const { through } = this;
    if (!through) return false;
    if (typeof data !== "string" && through.socket.bufferedAmount > FULL) return false;
    through.socket.send(data);
    return true;
  }

  /** Nothing has arrived for a while, so the line may be dead. */
  doubt() {
    if (this.age > DOUBT_EVERY) this.lay();
  }

  close() {
    this.closed = true;
    window.clearInterval(this.timer);
    for (const { socket } of this.lines) socket.close();
    this.lines.clear();
  }

  /** Milliseconds since the last line was laid. */
  private get age() {
    return performance.now() - Math.max(-Infinity, ...[...this.lines].map(({ since }) => since));
  }

  /** Lays another line, when one is needed. */
  private look = () => {
    const { through, lines, age } = this;
    if (through) {
      const left = through.until - performance.now();
      if (left < HEAD_START && age > DOUBT_EVERY) this.lay();
    } else if (!lines.size || (this.introduction.side === "guest" && age > ALONE_FOR)) this.lay();
  };

  private lay() {
    if (this.closed || this.failures >= MOST_FAILURES) return;
    if (this.lines.size >= MOST_LINES) this.hangUpOldest();
    const address = new URL("/api/relay", window.location.href);
    address.protocol = address.protocol.replace("http", "ws");
    const socket = new WebSocket(address);
    socket.binaryType = "arraybuffer";
    const since = performance.now();
    const line = { socket, since, until: Infinity, answered: false, together: false };
    this.lines.add(line);
    socket.addEventListener("open", () => socket.send(JSON.stringify(this.introduction)));
    socket.addEventListener("message", ({ data }) => this.hear(line, data));
    socket.addEventListener("close", () => {
      if (!this.lines.delete(line)) return;
      if (line.together) this.listener.onChange();
      if (line.answered) this.look();
      else this.failures++;
    });
  }

  private hear(line: Line, data: unknown) {
    const { listener } = this;
    if (this.closed) return;
    if (data instanceof ArrayBuffer) {
      listener.onData(data);
      return;
    }
    const text = String(data);
    const notice = readNotice(text);
    if (!notice) {
      listener.onText(text);
      return;
    }
    if (!line.answered) {
      line.answered = true;
      this.failures = 0;
      line.until = line.since + (notice.hangsUpIn ?? USUAL_LIFE);
    }
    line.together = notice.relay === "together";
    if (line.together) this.keepOnly(line);
    listener.onChange();
    if (notice.relay === "left") listener.onLeft();
  }

  /** Hangs up all older lines. They have done their work. */
  private keepOnly(line: Line) {
    for (const other of this.lines) if (other.since < line.since) this.hangUp(other);
  }

  private hangUpOldest() {
    const { through } = this;
    for (const line of this.lines) {
      if (line === through) continue;
      this.hangUp(line);
      return;
    }
  }

  private hangUp(line: Line) {
    this.lines.delete(line);
    line.socket.close();
  }
}
