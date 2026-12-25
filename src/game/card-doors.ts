import type { Sound } from "./sound";
import type { UiStore, VersusCard } from "./ui-state";

/** How long the two halves take to close and to open, in milliseconds. */
const CLOSES = 360;
export const OPENS = 340;

/** The card that covers the screen before a round, and says who fights whom. */
export class CardDoors {
  /** Nothing can be seen behind it. */
  closed = false;
  private timer = 0;

  constructor(
    private readonly ui: UiStore,
    private readonly sound: Sound,
  ) {}

  get showing() {
    return this.ui.get().card !== null;
  }

  /** Resolves when it covers the whole screen. */
  close(card: Omit<VersusCard, "opening">) {
    window.clearTimeout(this.timer);
    this.ui.set({ card: { ...card, opening: false } });
    if (!this.closed) this.sound.play("whoosh");
    return new Promise<void>((resolve) => {
      this.timer = window.setTimeout(
        () => {
          if (!this.closed) this.sound.play("slam");
          this.closed = true;
          resolve();
        },
        this.closed ? 0 : CLOSES,
      );
    });
  }

  open() {
    if (!this.closed) return;
    this.closed = false;
    const { card } = this.ui.get();
    this.ui.set({ card: card && { ...card, opening: true } });
    this.timer = window.setTimeout(() => this.ui.set({ card: null }), OPENS);
  }

  /** Away with it, without any show. */
  remove() {
    window.clearTimeout(this.timer);
    this.closed = false;
    if (this.showing) this.ui.set({ card: null });
  }
}
