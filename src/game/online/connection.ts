/** Give up looking for more ways to be reached after this long, in milliseconds. */
const MOST_GATHERING = 4000;
/** Once there is a way through the router, others rarely follow later than this. */
const ENOUGH_GATHERING = 600;
/** How long two browsers may take to reach each other. */
const MOST_CONNECTING = 20_000;
/** A sign of life, and a look at how long it takes. */
const PING_EVERY = 1000;
/** Without any sign of life for this long, it counts as lost. Somebody who said he would be away gets longer. */
const LOST_AFTER = 15_000;
const LOST_WHILE_AWAY = 180_000;

interface Listener {
  /** Something that must arrive, and in order. */
  onMessage(message: unknown): void;
  /** Something that comes often, and is allowed to get lost. */
  onPacket(data: ArrayBuffer): void;
  /** It is over, and will not come back. */
  onLost(): void;
}

/** A direct line to another browser. */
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
  private readonly opened: Promise<void>;
  private readonly trips: number[] = [];
  private lastSign = 0;
  private timer = 0;
  private closed = false;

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
    this.opened = Promise.all([opening(this.messages), opening(this.packets)]).then(() => {});

    this.messages.addEventListener("message", ({ data }) => {
      this.lastSign = performance.now();
      const message = parse(data);
      if (this.isPing(message)) return;
      if (this.listener) this.listener.onMessage(message);
      else this.early.push(message);
    });
    this.packets.addEventListener("message", ({ data }) => {
      this.lastSign = performance.now();
      if (data instanceof ArrayBuffer) this.listener?.onPacket(data);
    });
    for (const channel of [this.messages, this.packets]) {
      channel.addEventListener("close", this.lose);
    }
    this.peer.addEventListener("connectionstatechange", () => {
      if (this.peer.connectionState === "failed") this.lose();
    });
  }

  listen(listener: Listener) {
    this.listener = listener;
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

  /** Waits until both can talk. */
  async open(signal: AbortSignal) {
    const failed = new Promise<never>((_, reject) => {
      this.onFailure = () => reject(new Error("The two browsers can’t reach each other"));
      window.setTimeout(this.onFailure, MOST_CONNECTING);
      signal.addEventListener("abort", () => reject(signal.reason));
    });
    await Promise.race([this.opened, failed]);
    this.onFailure = null;
    this.lastSign = performance.now();
    this.timer = window.setInterval(this.ping, PING_EVERY);
    this.ping();
  }
  private onFailure: (() => void) | null = null;

  /* ---------------- talking ---------------- */

  send(message: object) {
    if (this.messages.readyState === "open") this.messages.send(JSON.stringify(message));
  }

  /** These may get lost, so whatever is in them has to be sent again until it is confirmed. */
  sendPacket(data: ArrayBuffer) {
    const { packets } = this;
    // with a full queue, an old packet would only hold up the next one
    if (packets.readyState === "open" && packets.bufferedAmount < 4000) packets.send(data);
  }

  private ping = () => {
    const now = performance.now();
    this.send({ ping: now });
    if (now - this.lastSign > (this.expectsSilence ? LOST_WHILE_AWAY : LOST_AFTER)) this.lose();
  };

  private isPing(message: unknown) {
    if (typeof message !== "object" || message === null) return false;
    if ("ping" in message) {
      this.send({ pong: message.ping });
      return true;
    }
    if (!("pong" in message)) return false;
    if (typeof message.pong === "number") {
      this.trips.push(performance.now() - message.pong);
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
    this.peer.close();
  }
}

const opening = (channel: RTCDataChannel) =>
  new Promise<void>((resolve) => channel.addEventListener("open", () => resolve()));

function parse(data: unknown): unknown {
  try {
    return JSON.parse(String(data));
  } catch {
    return null;
  }
}

/** This browser can't do it: it is very old, or the person has switched it off. */
export const canConnect = () => "RTCPeerConnection" in globalThis;
