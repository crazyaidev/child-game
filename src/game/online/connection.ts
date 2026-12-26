import { Detour } from "./detour";
import { isRecord } from "../save";
import type { Introduction } from "./relay-words";

/** Give up looking for more ways to be reached after this long, in milliseconds. */
const MOST_GATHERING = 4000;
/** Once there is a way through the router, others rarely follow later than this. */
const ENOUGH_GATHERING = 600;
/** After this long without a direct way, both try the way round as well. */
const DIRECT_GETS = 3500;
/** How long two browsers may take to reach each other. */
const MOST_CONNECTING = 25_000;
/** When the direct way opens after all, the way round stays for this long, until both have changed over. */
const CHANGES_OVER = 5000;
/** A sign of life, and a look at how long it takes. */
const PING_EVERY = 1000;
/** A message that nobody has confirmed after this long is sent again. */
const CONFIRMED_BY = 1500;
/** Without any sign of life for this long, it looks for another way. */
const QUIET_FOR = 3500;
/** And for this long, the other one counts as lost. Somebody who said he would be away gets longer. */
const LOST_AFTER = 15_000;
const LOST_WHILE_AWAY = 180_000;

interface Listener {
  /** Something that must arrive, and in order. */
  onMessage(message: unknown): void;
  /** Something that comes often, and is allowed to get lost. */
  onPacket(data: ArrayBuffer): void;
  /** The match goes round by the site now, or directly again. */
  onWay(round: boolean): void;
  /** It is over, and will not come back. */
  onLost(): void;
}

type Way = "direct" | "round";

/** A message on its way. */
interface Sent {
  number: number;
  text: string;
  at: number;
}

/**
 * A line to another browser. It is a direct one whenever their networks allow that. When they don't, or stop doing so
 * in the middle of a match, everything goes round by the site.
 */
export class Connection {
  private listener: Listener | null = null;
  /** Messages that came before anybody listened. */
  private readonly early: unknown[] = [];
  /** The other one said that he isn't looking at the page. */
  expectsSilence = false;

  private readonly peer: RTCPeerConnection;
  /** One for messages, and one for the steps of a match. */
  private readonly messages: RTCDataChannel;
  private readonly packets: RTCDataChannel;
  /** The direct way has been open. */
  private wasDirect = false;
  private detour: Detour | null = null;
  /** For the way round. Without it there is only the direct one. */
  private introduction: Introduction | null = null;
  private way: Way | null = null;
  /** When something last came the direct way, and that it has been too long ago. */
  private directSign = 0;
  private quiet = false;

  private arrive = () => {};
  private readonly opened = new Promise<void>((resolve) => (this.arrive = resolve));
  private readonly trips: number[] = [];
  private lastSign = 0;
  private timer = 0;
  private patience = 0;
  private closed = false;

  /** Messages are numbered, so that none gets lost or doubled when the way changes. */
  private count = 0;
  private unconfirmed: Sent[] = [];
  /** The number of the last message from the other browser. */
  private heard = 0;

  constructor(iceServers: RTCIceServer[]) {
    this.peer = new RTCPeerConnection({ iceServers });
    // both sides set up the same two channels, so nothing has to be agreed on
    this.messages = this.peer.createDataChannel("messages", { negotiated: true, id: 0 });
    this.packets = this.peer.createDataChannel("packets", {
      negotiated: true,
      id: 1,
      ordered: false,
      maxRetransmits: 0,
    });
    this.packets.binaryType = "arraybuffer";
    this.messages.addEventListener("message", ({ data }) => this.hear(String(data), "direct"));
    this.packets.addEventListener("message", ({ data }) => {
      if (data instanceof ArrayBuffer) this.take(data, "direct");
    });
    for (const channel of [this.messages, this.packets]) {
      channel.addEventListener("open", this.lookAtWays);
      channel.addEventListener("close", () => {
        // a channel that was open is only closed by the other side
        if (this.wasDirect && !this.detour?.works) this.lose();
        else this.goRound();
      });
    }
    this.peer.addEventListener("connectionstatechange", () => {
      if (this.troubled) this.goRound();
      this.lookAtWays();
    });
  }

  listen(listener: Listener) {
    this.listener = listener;
    listener.onWay(this.way === "round");
    for (const message of this.early.splice(0)) listener.onMessage(message);
  }

  /* ---------------- getting through ---------------- */

  async makeOffer() {
    await this.peer.setLocalDescription();
    return this.describe();
  }

  async makeAnswer(offer: string) {
    await this.peer.setRemoteDescription({ type: "offer", sdp: offer });
    await this.peer.setLocalDescription();
    return this.describe();
  }

  takeAnswer(answer: string) {
    return this.peer.setRemoteDescription({ type: "answer", sdp: answer });
  }

  /** Our side of the connection, with the ways to reach us. */
  private describe() {
    const { peer } = this;
    return new Promise<string>((resolve) => {
      const done = () => resolve(peer.localDescription!.sdp);
      window.setTimeout(done, MOST_GATHERING);
      peer.addEventListener("icecandidate", ({ candidate }) => {
        if (!candidate) done();
        else if (!/ typ host/.test(candidate.candidate)) window.setTimeout(done, ENOUGH_GATHERING);
      });
      if (peer.iceGatheringState === "complete") done();
    });
  }

  /**
   * Waits until both can talk.
   *
   * @param introduction for the way round, in case there is no direct one
   */
  async open(signal: AbortSignal, introduction: Introduction) {
    this.introduction = introduction;
    this.patience = window.setTimeout(this.goRound, DIRECT_GETS);
    if (this.troubled) this.goRound();
    const failed = new Promise<never>((_, reject) => {
      this.onFailure = () => reject(new Error("The two browsers can’t reach each other"));
      window.setTimeout(this.onFailure, MOST_CONNECTING);
      signal.addEventListener("abort", () => reject(signal.reason));
    });
    await Promise.race([this.opened, failed]);
    this.onFailure = null;
    this.lastSign = this.directSign = performance.now();
    this.timer = window.setInterval(this.ping, PING_EVERY);
    this.ping();
  }
  private onFailure: (() => void) | null = null;

  /** Something is wrong with the direct way. It may still get better. */
  private get troubled() {
    return this.quiet || ["disconnected", "failed"].includes(this.peer.connectionState);
  }

  private get direct() {
    return this.messages.readyState === "open" && this.packets.readyState === "open";
  }

  private goRound = () => {
    const { introduction, closed } = this;
    if (closed || this.detour || !introduction || (this.direct && !this.troubled)) return;
    this.detour = new Detour(introduction, {
      onText: (text) => this.hear(text, "round"),
      onData: (data) => this.take(data, "round"),
      onChange: this.lookAtWays,
      onLeft: () => {
        if (!this.direct || this.troubled) this.lose();
      },
    });
  };

  /** One of the two ways has just opened or closed. The direct one comes first. */
  private lookAtWays = () => {
    if (this.closed) return;
    const { direct, detour, troubled } = this;
    this.wasDirect ||= direct;
    const round = !!detour?.works;
    const way = direct && !(troubled && round) ? "direct" : round ? "round" : null;
    if (way === this.way) return;
    this.way = way;
    if (!way) return;
    this.trips.length = 0;
    this.sendAgain();
    this.arrive();
    this.listener?.onWay(way === "round");
    if (way === "direct") window.setTimeout(this.comeBack, CHANGES_OVER);
  };

  /** The way round isn't needed any more. */
  private comeBack = () => {
    if (this.way !== "direct" || this.troubled) return;
    this.detour?.close();
    this.detour = null;
  };

  /* ---------------- talking ---------------- */

  send(message: object) {
    const number = ++this.count;
    const text = JSON.stringify({ ...message, number });
    this.unconfirmed.push({ number, text, at: performance.now() });
    this.transmit(text);
  }

  private transmit(text: string, way = this.way) {
    if (way === "round") this.detour?.send(text);
    else if (this.messages.readyState === "open") this.messages.send(text);
  }

  private sendAgain() {
    const now = performance.now();
    for (const sent of this.unconfirmed) {
      sent.at = now;
      this.transmit(sent.text);
    }
  }

  /** These may get lost, so whatever is in them has to be sent again until it is confirmed. */
  sendPacket(data: ArrayBuffer) {
    const { packets } = this;
    if (this.way === "round") this.detour!.send(data);
    // with a full queue, an old packet would only hold up the next one
    else if (packets.readyState === "open" && packets.bufferedAmount < 4000) packets.send(data);
  }

  private take(data: ArrayBuffer, way: Way) {
    this.notice(way);
    this.listener?.onPacket(data);
  }

  /** Something has arrived. */
  private notice(way: Way) {
    this.lastSign = performance.now();
    if (way !== "direct") return;
    this.directSign = this.lastSign;
    if (!this.quiet) return;
    this.quiet = false;
    this.lookAtWays();
  }

  private hear(text: string, way: Way) {
    this.notice(way);
    const message = parse(text);
    if (!isRecord(message) || this.isPing(message, way)) return;
    const { number } = message;
    if (typeof number === "number") {
      // it came both ways, or one before it is still missing and both will be sent again
      if (number !== this.heard + 1) return;
      this.heard = number;
    }
    if (this.listener) this.listener.onMessage(message);
    else this.early.push(message);
  }

  /** Goes both ways, to notice when the direct one is blocked, and when it is free again. */
  private ping = () => {
    const now = performance.now();
    const ping = JSON.stringify({ ping: now, heard: this.heard });
    this.transmit(ping, "direct");
    this.transmit(ping, "round");
    const [oldest] = this.unconfirmed;
    if (oldest && now - oldest.at > CONFIRMED_BY) this.sendAgain();

    const { silence, direct, expectsSilence } = this;
    if (direct && !this.quiet && !expectsSilence && now - this.directSign > QUIET_FOR) {
      this.quiet = true;
      this.goRound();
      this.lookAtWays();
    }
    if (silence > QUIET_FOR && !expectsSilence) this.detour?.doubt();
    if (silence > (expectsSilence ? LOST_WHILE_AWAY : LOST_AFTER)) this.lose();
  };

  private isPing(message: Record<string, unknown>, way: Way) {
    const { ping, pong, heard } = message;
    if (ping === undefined && pong === undefined) return false;
    if (typeof heard === "number") {
      this.unconfirmed = this.unconfirmed.filter(({ number }) => number > heard);
    }
    if (ping !== undefined) this.transmit(JSON.stringify({ pong: ping, heard: this.heard }), way);
    else if (typeof pong === "number" && way === this.way) {
      this.trips.push(performance.now() - pong);
      if (this.trips.length > 8) this.trips.shift();
    }
    return true;
  }

  /** Milliseconds there and back. The quickest of the last few, since a slow one was only held up. */
  get roundTrip() {
    return this.trips.length ? Math.min(...this.trips) : 0;
  }

  /** Milliseconds since anything arrived. */
  get silence() {
    return performance.now() - this.lastSign;
  }

  /* ---------------- the end ---------------- */

  private lose = () => {
    if (this.closed) return;
    this.close();
    if (this.onFailure) this.onFailure();
    else this.listener?.onLost();
  };

  close() {
    this.closed = true;
    window.clearInterval(this.timer);
    window.clearTimeout(this.patience);
    this.detour?.close();
    this.peer.close();
  }
}

function parse(data: string): unknown {
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

/** This browser can't do it: it is very old, or the person has switched it off. */
export const canConnect = () => "RTCPeerConnection" in globalThis;
