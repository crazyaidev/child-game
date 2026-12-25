import { FIGHTERS } from "../data/fighters";
import { FOES } from "../data/foes";
import type { Game } from "../game";
import { clamp } from "../math";
import { celebrate, payToyFight } from "../rounds";
import type { InputBits } from "../sim/input";
import { Match, RESULT_STEPS } from "../sim/match";
import type { Hand } from "../sim/player";
import { Random } from "../sim/random";
import type { Contender, Receipt } from "../ui-state";
import type { Connection } from "./connection";
import type { Contestant, Start } from "./messages";
import { pack, unpack } from "./packets";
import { Rollback, type Moment } from "./rollback";
import { SteadyEffects } from "./steady-effects";

/** The card opens this many steps before the bow. */
const CARD_OPENS = 20;
/** It starts to close this many steps before the next round, so the marks are empty behind it. */
const CARD_CLOSES = 36;
/** With nothing new to say, a packet goes out this often, in milliseconds. */
const IDLE = 50;

/** One match with a friend, from the card with both names to the result. */
export class SharedMatch {
  readonly match: Match;
  /** The result is settled. From here on, both browsers go on by themselves. */
  over = false;
  /** Credits from all rounds. */
  private earned = 0;
  private readonly rollback: Rollback;
  private lastPacket = 0;

  /** @param me your place: 0 for the host, 1 for the guest */
  constructor(
    private readonly game: Game,
    private readonly connection: Connection,
    readonly start: Start,
    private readonly me: number,
    onMismatch: () => void,
  ) {
    const { players, mode, level, seed, round, wins } = start;
    const effects = new SteadyEffects(game.effects);
    this.match = new Match({
      mode,
      level,
      fighters: players.map(({ fighter }) => fighter),
      random: new Random(seed),
      effects,
    });
    this.match.begin(
      players.map(({ gear }): Hand[] => ["bare", ...gear]),
      { round, wins: [...wins] },
    );
    this.rollback = new Rollback({
      match: this.match,
      me,
      delay: delayFor(connection.roundTrip),
      effects,
      onSettled: this.onSettled,
      onMismatch,
    });
  }

  /** It has to wait for the other player's input. */
  get stuck() {
    return !this.over && this.rollback.stuck;
  }

  get pace() {
    return this.over ? 1 : this.rollback.pace;
  }

  /** One sixtieth of a second. */
  step(bits: InputBits) {
    if (this.over) {
      this.match.step([0, 0]);
      return;
    }
    const before = this.match.players.map(({ x }) => x);
    const { replayed } = this.rollback;
    this.rollback.step(bits);
    // after going back, whoever turned out to stand somewhere else glides there
    if (this.rollback.replayed > replayed) this.game.smoothOver(before);
    const { phase, phaseFrame } = this.match;
    if (phase === "intro" && phaseFrame >= -CARD_OPENS) this.game.doors.open();
  }

  /** After every picture. */
  sendSteps(fresh: boolean) {
    if (this.over && this.rollback.delivered) return;
    const now = performance.now();
    if (!fresh && now - this.lastPacket < IDLE) return;
    this.lastPacket = now;
    this.connection.sendPacket(pack(this.rollback.packet(this.start.match & 0xff)));
  }

  receive(data: ArrayBuffer) {
    const packet = unpack(data);
    if (packet?.match === (this.start.match & 0xff)) this.rollback.receive(packet);
  }

  /** Runs once for every step, when nothing about it can change any more. */
  private onSettled = (moment: Moment) => {
    const { game } = this;
    this.earned += celebrate(game, moment);
    const { phase, phaseFrame } = moment;
    const last = this.isLast;
    if (
      phaseFrame === RESULT_STEPS - CARD_CLOSES &&
      !last &&
      (phase === "ko" || phase === "point")
    ) {
      void game.doors.close(cardFor(this.start, this.me, this.nextRound));
    }
    if (phase === "over" && !this.over) this.finish();
  };

  /** There won't be another round. */
  private get isLast() {
    const { match } = this;
    if (match.mode === "versus") return match.champion !== null;
    return match.phase !== "ko" || match.round === FOES.length - 1;
  }

  private get nextRound() {
    const { round, wins } = this.match;
    return { round: round + 1, wins };
  }

  private finish() {
    this.over = true;
    const { game, match, me } = this;
    const { robot, wins } = match;
    let won = match.champion === me;
    let receipt: Receipt;
    if (robot) {
      won = robot.hp <= 0;
      receipt = { rows: [], total: this.earned };
    } else receipt = payToyFight(game, won);
    game.ui.set({
      menu: {
        kind: "together",
        won,
        foe: robot?.foe.name ?? null,
        wins: [wins[me], wins[1 - me]],
        receipt,
      },
    });
  }
}

/** Steps between a key and its effect. The further away your friend, the more of the way it has to hide. */
function delayFor(roundTrip: number) {
  const steps = roundTrip / 2 / (1000 / 60);
  return clamp(Math.round(1 + steps / 3), 1, 4);
}

const contender = ({ name, fighter, outfit }: Contestant): Contender => ({
  name: name || FIGHTERS[fighter].name,
  looks: outfit,
});

/** The card for a round, as you see it: you on the left. */
export function cardFor(
  { players, mode }: Start,
  me: number,
  { round, wins }: { round: number; wins: readonly number[] },
) {
  const you = contender(players[me]);
  const friend = contender(players[1 - me]);
  if (mode === "team") {
    const { name, kind } = FOES[round];
    const right = { name, looks: kind };
    return { left: you, partner: friend, right, text: `Robot ${round + 1} of ${FOES.length}` };
  }
  const ours = wins[me];
  const theirs = wins[1 - me];
  const text =
    round === 0
      ? "Win two rounds"
      : ours === theirs
        ? ours
          ? "One each, this one decides"
          : `Round ${round + 1}`
        : ours > theirs
          ? "You lead by a round"
          : `${friend.name} leads by a round`;
  return { left: you, right: friend, text };
}
