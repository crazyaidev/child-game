/** A small seeded generator, so a fight can be replayed exactly from its seed. */
export class Random {
  constructor(private seed = (Math.random() * 2 ** 31) | 0) {}

  /** A number from 0 to 1. */
  next = () => {
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  };

  /** A number from -0.5 to 0.5. */
  spread = () => this.next() - 0.5;

  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length * 0.9999)];
  }

  reset(seed: number) {
    this.seed = seed;
  }
}
