import { Combination } from "./combination";

/*
 * One technique is on no list, and only one person can do it. He has a code, which he opens once on each of his
 * devices. In it are his half of a pair of keys, and what he has to press. The other half is here: with it, every
 * browser can tell whether it is him, but nobody can pretend to be.
 */

const PUBLIC = {
  kty: "EC",
  crv: "P-256",
  x: "09b5BrI_ZQPCH6EkBVzL1GV8r0KjFBpx-gh4pyGE9Mo",
  y: "NZUsYiTRsD5yYEPvS5Rfy3_sABsox7LZE5j-UFYThCI",
} as const;
const CURVE = { name: "ECDSA", namedCurve: "P-256" } as const;
const SIGNATURE = { name: "ECDSA", hash: "SHA-256" } as const;

const KEPT_AS = "eight-masters:gift";
/** The code comes behind this at the end of the address. That part is never sent to the server. */
const MARK = "#gift=";
/** His half of the keys has this many bytes. */
const HALF = 32;

export type GiftNews = "ready" | "broken" | "insecure";

/** What only he has. */
export class Gift {
  private constructor(
    readonly combination: Combination,
    private readonly half: CryptoKey,
  ) {}

  /** `null` if the code isn't his, or isn't complete. */
  static async from(code: string): Promise<Gift | null> {
    try {
      const bytes = fromText(code);
      const combination = Combination.read(new TextDecoder().decode(bytes.slice(HALF)));
      if (!combination) return null;
      const key = { ...PUBLIC, d: toText(bytes.slice(0, HALF)) };
      const half = await crypto.subtle.importKey("jwk", key, CURVE, false, ["sign"]);
      const gift = new Gift(combination, half);
      const trial = crypto.randomUUID();
      return (await isProven(trial, await gift.prove(trial))) ? gift : null;
    } catch {
      return null;
    }
  }

  /** Signs a statement, so that others can see it comes from him. */
  async prove(statement: string) {
    const bytes = new TextEncoder().encode(statement);
    return toText(new Uint8Array(await crypto.subtle.sign(SIGNATURE, this.half, bytes)));
  }
}

/** Whether a statement was signed by him. */
export async function isProven(statement: string, proof: string) {
  try {
    const half = await crypto.subtle.importKey("jwk", PUBLIC, CURVE, false, ["verify"]);
    const bytes = new TextEncoder().encode(statement);
    return await crypto.subtle.verify(SIGNATURE, half, fromText(proof), bytes);
  } catch {
    return false;
  }
}

/** The gift of this device, if it has one, and what there is to say when a code has just been opened. */
export async function openGift(): Promise<{ gift: Gift | null; news: GiftNews | null }> {
  const code = takeCode();
  if (code !== null && !window.isSecureContext) return { gift: null, news: "insecure" };
  const gift = code === null ? null : await Gift.from(code);
  if (gift) {
    keep(code!);
    return { gift, news: "ready" };
  }
  const kept = keptCode();
  return { gift: kept ? await Gift.from(kept) : null, news: code === null ? null : "broken" };
}

/** Somebody has opened a code while the game was running already. */
export const bringsCode = () => window.location.hash.startsWith(MARK);

/** Takes the code out of the address, so nobody sees it there, or gets it along with an invitation. */
function takeCode() {
  if (!bringsCode()) return null;
  const { hash, pathname, search } = window.location;
  window.history.replaceState(null, "", pathname + search);
  return hash.slice(MARK.length);
}

function keptCode() {
  try {
    return localStorage.getItem(KEPT_AS);
  } catch {
    return null;
  }
}

function keep(code: string) {
  try {
    localStorage.setItem(KEPT_AS, code);
  } catch {}
}

/* Bytes as letters that can be part of an address. */

const toText = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

const fromText = (text: string) =>
  Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (letter) =>
    letter.charCodeAt(0),
  );
