/** What the card before a round says about the score. `ours` and `theirs` are rounds won. */
export function scoreText(round: number, ours: number, theirs: number, other: string) {
  if (round === 0) return "Win two rounds";
  if (ours === theirs) return ours ? "One each, this one decides" : `Round ${round + 1}`;
  return ours > theirs ? "You lead by a round" : `${other} leads by a round`;
}
