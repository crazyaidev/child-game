/*
 * What a browser and the site say to each other when the site passes a match on. Everything else that comes along is
 * for the other browser.
 */

export type Side = "host" | "guest";

/** The first thing a browser says. Only the two browsers and the site know the ticket. */
export interface Introduction {
  ticket: string;
  side: Side;
}

/** What the site says about the line. */
export interface Notice {
  relay:
    /** The other browser is here too, so everything gets through. */
    | "together"
    /** The other browser isn't here, or not any more. */
    | "alone"
    /** The other browser has closed the page. */
    | "left";
  /** The site has to hang up after this many milliseconds, if it knows. */
  hangsUpIn?: number;
}

const parse = (text: string): Partial<Record<string, unknown>> => {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null ? value : {};
  } catch {
    return {};
  }
};

export function readIntroduction(text: string): Introduction | null {
  const { ticket, side } = parse(text);
  if (typeof ticket !== "string" || (side !== "host" && side !== "guest")) return null;
  return { ticket, side };
}

/** `null` is something from the other browser. */
export function readNotice(text: string): Notice | null {
  const { relay, hangsUpIn } = parse(text);
  if (relay !== "together" && relay !== "alone" && relay !== "left") return null;
  return typeof hangsUpIn === "number" ? { relay, hangsUpIn } : { relay };
}
