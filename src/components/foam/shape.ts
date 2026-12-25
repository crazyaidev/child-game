/** What one side of a foam tile does: a knob sticks out, a notch takes the knob of its neighbour. */
export type Side = "knob" | "notch" | "flat";

export interface TileSides {
  top?: Side;
  right?: Side;
  bottom?: Side;
  left?: Side;
}

type Point = readonly [x: number, y: number];

const round = (value: number) => Number(value.toFixed(2));

/** The outline of a tile like those of the play mat, as an SVG path. */
export function tilePath(
  width: number,
  height: number,
  { top = "flat", right = "flat", bottom = "flat", left = "flat" }: TileSides = {},
) {
  const unit = Math.min(width, height);
  return [
    "M0 0",
    side(width, unit, top, ([x, y]) => [x, y]),
    side(height, unit, right, ([x, y]) => [width - y, x]),
    side(width, unit, bottom, ([x, y]) => [width - x, height - y]),
    side(height, unit, left, ([x, y]) => [y, height - x]),
    "Z",
  ].join("");
}

/** One side, drawn from left to right with the outside above it. `place` turns it to where it belongs. */
function side(length: number, unit: number, kind: Side, place: (point: Point) => Point) {
  const line = (x: number, y: number) => `L${place([x, y]).map(round).join(" ")}`;
  if (kind === "flat") return line(length, 0);

  // a round head on a neck, with a small fillet on both sides of the neck
  const head = 0.15 * unit;
  const fillet = 0.06 * unit;
  const rise = 0.155 * unit;
  const spread = Math.sqrt((head + fillet) ** 2 - (rise - fillet) ** 2);
  const share = head / (head + fillet);
  const out = kind === "knob" ? 1 : -1;
  const neck = -out * (rise - (rise - fillet) * share);
  const middle = length / 2;
  const arc = (radius: number, large: 0 | 1, turn: 0 | 1, x: number, y: number) =>
    `A${round(radius)} ${round(radius)} 0 ${large} ${turn} ${place([x, y]).map(round).join(" ")}`;
  const inwards = out > 0 ? 0 : 1;
  const outwards = out > 0 ? 1 : 0;
  return [
    line(middle - spread, 0),
    arc(fillet, 0, inwards, middle - spread * share, neck),
    arc(head, 1, outwards, middle + spread * share, neck),
    arc(fillet, 0, inwards, middle + spread, 0),
    line(length, 0),
  ].join("");
}
