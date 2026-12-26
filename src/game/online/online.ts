import type { Game } from "../game";
import { FIGHTERS } from "../data/fighters";
import { toldApart } from "../data/outfits";
import { isProven } from "../secret/gift";
import type { FighterId } from "../types";
import { NOT_ONLINE, type OnlineProblem, type OnlineState } from "../ui-state";
import { RULES } from "../sim/rules";
import { canConnect, Connection } from "./connection";
import {
  cleanName,
  readMessage,
  type Contestant,
  type Message,
  type Seat,
  type Settings,
  type Start,
} from "./messages";
import {
  closeRoom,
  lookIntoRoom,
  openRoom,
  RoomError,
  sendAnswer,
  sendOffer,
  waitForAnswer,
  waitForOffer,
  type Room,
} from "./rooms";
import type { Side } from "./relay-words";
import { cardFor, SharedMatch } from "./shared-match";

/** How long a guest waits for the host's browser, in milliseconds. A phone may have put it to sleep. */
const PATIENCE = 180_000;
/** Standing still for this long gets a word of explanation, in milliseconds. */
const HELD_AFTER = 600;

/** Playing with a friend: finding each other, choosing fighters, and one match after the other. */
export class Online {
  /** The match that is on, or the one whose result is showing. */
  shared: SharedMatch | null = null;
  private connection: Connection | null = null;
  private room: Room | null = null;
  /** Stops whatever is going on at the door. */
  private trying = new AbortController();
  /** What your friend knows about you. */
  private told: Seat | null = null;
  private matches = 0;
  private stuckSince = 0;
  /** Names this connection, so that nothing signed for it is good for another one. */
  private ticket = "";
  /** The technique that is on no list: your friend knows that you have it, and you know whether he does. */
  private yours = false;
  private his = false;

  constructor(private readonly game: Game) {}

  /** Says goodbye when the page is closed, until `signal` says stop. */
  watchPage(signal: AbortSignal) {
    const close = () => (this.together ? this.end("lost") : this.room && this.stopTrying());
    window.addEventListener("pagehide", close, { signal });
  }

  private get state() {
    return this.game.ui.get().online;
  }

  private set(changes: Partial<OnlineState>) {
    this.game.ui.set({ online: { ...this.state, ...changes } });
  }

  /** You and a friend are connected. */
  get together() {
    return this.connection !== null;
  }

  get friend() {
    return this.state.friend;
  }

  get friendName() {
    return this.state.friend?.name || "Friend";
  }

  /** Your place in every match: the host has the first. */
  private get me() {
    return this.state.host ? 0 : 1;
  }

  /* ---------------- at the door ---------------- */

  /** @param code from an invitation */
  goToDoor = (code = "") => {
    this.game.ui.set({ menu: { kind: "friend" } });
    this.set({ ...NOT_ONLINE, code, problem: canConnect() ? null : "unsupported" });
  };

  typeCode = (code: string) => this.set({ code, problem: null });

  /** Back from waiting. */
  stopTrying = () => {
    this.hangUp();
    this.set({ ...NOT_ONLINE });
  };

  private begin(changes: Partial<OnlineState>) {
    this.hangUp();
    this.trying = new AbortController();
    this.set({ ...NOT_ONLINE, ...changes });
    return this.trying.signal;
  }

  open = async () => {
    const signal = this.begin({ stage: "opening", host: true });
    try {
      const room = await openRoom(signal);
      this.room = room;
      this.set({ stage: "waiting", code: room.code });
      let ticket = "";
      for (;;) {
        const offer = await waitForOffer(room, ticket, signal);
        ticket = offer.ticket;
        const connection = await this.letIn(room, offer, signal);
        if (!connection) {
          this.set({ problem: "no-way" });
          continue;
        }
        closeRoom(room);
        this.room = null;
        this.meet(connection, ticket);
        return;
      }
    } catch (error) {
      if (!signal.aborted) this.giveUp(error);
    }
  };

  /** Answers a guest. If the two can't reach each other, the room stays open for another try. */
  private async letIn(
    room: Room,
    { ticket, sdp }: { ticket: string; sdp: string },
    signal: AbortSignal,
  ) {
    const connection = new Connection(room.iceServers);
    try {
      const answer = await connection.makeAnswer(sdp);
      await sendAnswer(room, { ticket, sdp: answer }, signal);
      await connection.open(signal, { ticket, side: "host" });
      return connection;
    } catch (error) {
      connection.close();
      if (signal.aborted || error instanceof RoomError) throw error;
      console.warn(error);
      return null;
    }
  }

  join = async (code: string) => {
    const signal = this.begin({ stage: "joining", code });
    let connection: Connection | null = null;
    try {
      const { iceServers } = await lookIntoRoom(code, signal);
      connection = new Connection(iceServers);
      const ticket = await sendOffer(code, await connection.makeOffer(), signal);
      const patience = AbortSignal.any([signal, AbortSignal.timeout(PATIENCE)]);
      await connection.takeAnswer(await waitForAnswer(code, ticket, patience));
      await connection.open(signal, { ticket, side: "guest" });
      this.meet(connection, ticket);
    } catch (error) {
      connection?.close();
      if (!signal.aborted) this.giveUp(error);
    }
  };

  private giveUp(error: unknown) {
    let problem: OnlineProblem = "no-way";
    if (error instanceof RoomError) ({ problem } = error);
    else if (error instanceof DOMException && error.name === "TimeoutError") problem = "no-answer";
    else console.warn(error);
    const { code, host } = this.state;
    if (host && problem === "no-room") problem = "expired";
    this.hangUp();
    this.set({ ...NOT_ONLINE, code: host ? "" : code, problem });
  }

  /* ---------------- together ---------------- */

  private meet(connection: Connection, ticket: string) {
    const { game } = this;
    this.connection = connection;
    this.told = null;
    this.matches = 0;
    this.ticket = ticket;
    this.yours = this.his = false;
    this.set({
      stage: "together",
      problem: null,
      settings: { mode: "versus", level: game.save.level },
    });
    game.ui.set({ menu: { kind: "friend" } });
    game.sound.play("join");
    connection.listen({
      onMessage: (value) => {
        const message = readMessage(value);
        if (message && this.connection === connection) this.hear(message);
      },
      onPacket: (data) => this.shared?.receive(data),
      onWay: (round) => {
        if (this.connection === connection) this.set({ round });
      },
      onLost: () => {
        if (this.connection === connection) this.end("lost");
      },
    });
    this.say({ type: "hello", rules: RULES });
    if (this.state.host) this.say({ type: "settings", settings: this.state.settings });
    this.tellFriend();
    void this.prove();
  }

  private say(message: Message) {
    this.connection?.send(message);
  }

  /** What each side signs. */
  private statement(side: Side) {
    return `${this.ticket} ${side}`;
  }

  /** If you have the gift, your friend's browser has to be sure of it before it lets you use it. */
  private async prove() {
    const { connection } = this;
    const { gift } = this.game;
    if (!gift) return;
    const proof = await gift.prove(this.statement(this.state.host ? "host" : "guest"));
    if (this.connection === connection) this.say({ type: "proof", proof });
  }

  private async check(proof: string) {
    const { connection } = this;
    const proven = await isProven(this.statement(this.state.host ? "guest" : "host"), proof);
    if (!proven || this.connection !== connection) return;
    this.his = true;
    this.say({ type: "proven" });
  }

  private hear(message: Message) {
    switch (message.type) {
      case "hello":
        if (message.rules !== RULES) this.end("other-version");
        break;
      case "seat":
        this.connection!.expectsSilence = message.seat.away;
        this.set({ friend: message.seat });
        void this.gather();
        this.startWhenReady();
        break;
      case "settings":
        if (this.state.host) break;
        this.set({ settings: message.settings, ready: false });
        this.tellFriend();
        break;
      case "start":
        if (!this.state.host) void this.play(this.believed(message.start));
        break;
      case "proof":
        void this.check(message.proof);
        break;
      case "proven":
        this.yours = this.game.gift !== null;
        break;
      case "bye":
        this.end("left");
    }
  }

  /** Tells your friend what has changed on your side, if anything has. */
  tellFriend = () => {
    if (!this.connection) return;
    const { game, told } = this;
    const { fighter, kit, name } = game.save;
    const { wears: outfit, carries: gear } = kit[fighter];
    const looksNew = told?.fighter !== fighter || told.outfit !== outfit;
    if (looksNew) this.set({ ready: false });
    const seat: Seat = {
      name: cleanName(name).trim(),
      fighter,
      outfit,
      gear,
      ready: this.state.ready,
      away: game.paused || document.hidden,
      loaded: game.library.loaded,
    };
    if (JSON.stringify(seat) === JSON.stringify(told)) return;
    this.told = seat;
    this.say({ type: "seat", seat });
    if (looksNew) void this.gather();
  };

  decide(changes: Partial<Settings>) {
    const settings = { ...this.state.settings, ...changes };
    this.set({ settings, ready: false });
    this.say({ type: "settings", settings });
    this.tellFriend();
  }

  setReady = (ready: boolean) => {
    this.set({ ready });
    this.tellFriend();
    this.startWhenReady();
  };

  /** Downloads whoever your friend has picked. Unless a match is on, you both step onto the platform. */
  private async gather() {
    const { game, connection } = this;
    const { friend } = this.state;
    if (!friend) return;
    const { fighter } = friend;
    try {
      await game.prepare(fighter, "friend", (fetching) => this.set({ fetching }));
    } catch (error) {
      if (this.connection !== connection) return;
      console.warn(error);
      this.end("download");
      return;
    }
    if (this.connection !== connection) return;
    this.set({ fetching: null });
    this.tellFriend();
    this.startWhenReady();
    // he may have picked somebody else in the meantime
    if (this.shared || this.state.friend?.fighter !== fighter) return;
    this.showBoth();
  }

  private showBoth() {
    const { game, told } = this;
    const { friend } = this.state;
    if (!told || !friend) return;
    const players = this.inOrder(told, friend);
    const looks = players.map(({ fighter, outfit }) => `${fighter} ${outfit}`).join();
    if (looks === this.shown) return;
    this.shown = looks;
    const [host, guest] = players;
    game.standOpposite(
      [host.fighter, guest.fighter],
      this.me,
      toldApart(host.outfit, guest.outfit),
      FIGHTERS[host.fighter].home,
    );
  }
  /** Who stands there now, while you both choose. */
  private shown = "";

  private inOrder<T>(yours: T, theirs: T): readonly [host: T, guest: T] {
    return this.state.host ? [yours, theirs] : [theirs, yours];
  }

  /* ---------------- playing ---------------- */

  private startWhenReady() {
    const { told, connection, game } = this;
    const { host, friend, settings, ready } = this.state;
    if (!host || !ready || !friend?.ready || !told || !connection) return;
    const everybodyHas = (id: FighterId) => told.loaded.includes(id) && friend.loaded.includes(id);
    if (!everybodyHas(told.fighter) || !everybodyHas(friend.fighter)) return;
    const outfits = toldApart(told.outfit, friend.outfit);
    const contestant = ({ name, fighter, gear }: Seat, i: number): Contestant => {
      return { name, fighter, outfit: outfits[i], gear };
    };
    this.start({
      ...settings,
      match: this.matches + 1,
      seed: Math.floor(game.random.next() * 0x7fffffff),
      round: 0,
      wins: [0, 0],
      players: [contestant(told, 0), contestant(friend, 1)],
      gifted: [this.yours, this.his],
    });
  }

  /** The host says who has the gift. You only believe what you have checked yourself. */
  private believed(start: Start): Start {
    const [host, guest] = start.gifted;
    return { ...start, gifted: [host && this.his, guest && this.yours] };
  }

  /** The host begins a little later than he says so, because his words need time to arrive. */
  private start(start: Start) {
    const { connection } = this;
    this.matches = start.match;
    this.forgetReady();
    this.say({ type: "start", start });
    window.setTimeout(() => {
      if (this.connection === connection) void this.play(start);
    }, connection!.roundTrip / 2);
  }

  /** Both sides do this at the start of a match, so nobody has to say it. */
  private forgetReady() {
    const { friend } = this.state;
    if (this.told) this.told = { ...this.told, ready: false };
    this.set({ ready: false, friend: friend && { ...friend, ready: false } });
  }

  private async play(start: Start) {
    const { game, connection, me } = this;
    this.matches = start.match;
    this.forgetReady();
    const [you, friend] = me ? [start.players[1], start.players[0]] : start.players;
    await Promise.all([
      game.doors.close(cardFor(start, me, start)),
      game.prepare(you.fighter, "you"),
      game.prepare(friend.fighter, "friend"),
      start.gifted.includes(true) && game.loadMoon(),
    ]);
    if (this.connection !== connection || this.matches !== start.match) return;
    this.shared = new SharedMatch(game, connection!, start, me, () => this.startAgain(start));
    this.shown = "";
    game.beginShared(
      this.shared.match,
      me,
      start.players.map(({ outfit }) => outfit),
    );
    this.tellFriend();
  }

  /** The two browsers don't agree any more, which should never happen. The host starts the round again. */
  private startAgain(start: Start) {
    const { shared, game } = this;
    if (!this.state.host || this.matches !== start.match || !shared) return;
    console.warn("The two matches were no longer the same");
    const { round, wins } = shared.match;
    const seed = Math.floor(game.random.next() * 0x7fffffff);
    this.start({ ...start, match: start.match + 1, seed, round, wins: [wins[0] % 2, wins[1] % 2] });
  }

  /** From the result back to choosing fighters. */
  choose = () => {
    this.shared = null;
    this.set({ held: null });
    this.game.ui.set({ menu: { kind: "friend" }, inRound: false });
    this.showBoth();
  };

  get stuck() {
    return this.shared?.stuck ?? false;
  }

  get pace() {
    return this.shared?.pace ?? 1;
  }

  /** After every picture. @param steps how many steps the match has just made */
  afterSteps(steps: number) {
    const { shared, state } = this;
    if (!shared || !this.connection) return;
    shared.sendSteps(steps > 0);
    const now = performance.now();
    if (!shared.stuck) this.stuckSince = now;
    const silent = now - this.stuckSince > HELD_AFTER;
    const held = shared.over ? null : state.friend?.away ? "away" : silent ? "silent" : null;
    if (held !== state.held) this.set({ held });
  }

  /* ---------------- the end ---------------- */

  /** Your friend is gone. A result that is showing stays. */
  private end(problem: OnlineProblem) {
    const { friend } = this.state;
    const { game } = this;
    this.hangUp();
    if (!this.shared?.over) {
      this.shared = null;
      game.showTitle();
      game.ui.set({ menu: { kind: "friend" } });
    }
    this.set({ ...NOT_ONLINE, problem, friend });
  }

  /** Back to playing alone. */
  leave() {
    this.hangUp();
    this.shared = null;
    this.set({ ...NOT_ONLINE });
    if (this.game.match.mode !== "solo") this.game.enterAlone();
  }

  /** Says goodbye, and closes everything that is open. */
  hangUp() {
    const { connection, room } = this;
    this.trying.abort();
    if (room) closeRoom(room);
    if (connection) {
      connection.send({ type: "bye" });
      // it needs a moment to get out
      window.setTimeout(() => connection.close(), 200);
    }
    this.room = this.connection = this.told = null;
    this.shown = "";
    this.game.doors.remove();
  }
}
