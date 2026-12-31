import { Combination } from "./combination";

/*
 * One technique is on no list, and only one person can do it. He has a code, which he opens once on each of his
 * devices. It is his half of a pair of keys. The other half is here: with it, every browser can tell whether it is
 * him, but nobody can pretend to be.
 */

const PUBLIC = {
  kty: "EC",
  crv: "P-256",
  x: "09b5BrI_ZQPCH6EkBVzL1GV8r0KjFBpx-gh4pyGE9Mo",
  y: "NZUsYiTRsD5yYEPvS5Rfy3_sABsox7LZE5j-UFYThCI",
} as const;
const CURVE = { name: "ECDSA", namedCurve: "P-256" } as const;
const SIGNATURE = { name: "ECDSA", hash: "SHA-256" } as const;

/** What he has to press, such as "x y z". It takes his half of the keys to read it. */
const SEALED = "-mHx8ypgmF0LXPUOx3Qo4x2WpJJ1kgy8M4H9AwZb55nEFyWBZjLEVd_DJVoe1M8dwLigCUyRJxMF7Pt_";
/** So many bytes at its beginning only make it look different every time it is sealed. */
const NONCE = 12;

const KEPT_AS = "eight-masters:gift";
/** The code comes behind this at the end of the address. That part is never sent to the server. */
const MARK = "#gift=";
/** His half of the keys has this many bytes. Codes may be longer: what he had to press used to be in there, too. */
const HALF = 32;

export type GiftNews = "ready" | "broken" | "insecure";

/** What only he has. */
export class Gift {
  private constructor(
    readonly combination: Combination,
    private readonly key: CryptoKey,
  ) {}

  /** `null` if the code isn't his, or isn't complete. */
  static async from(code: string): Promise<Gift | null> {
    try {
      const half = fromText(code).slice(0, HALF);
      // nobody else can open this
      const combination = Combination.read(await unseal(SEALED, half));
      const jwk = { ...PUBLIC, d: toText(half) };
      const key = await crypto.subtle.importKey("jwk", jwk, CURVE, false, ["sign"]);
      return combination && new Gift(combination, key);
    } catch {
      return null;
    }
  }

  /** Signs a statement, so that others can see it comes from him. */
  async prove(statement: string) {
    const signature = await crypto.subtle.sign(SIGNATURE, this.key, encode(statement));
    return toText(new Uint8Array(signature));
  }
}

/** Throws if it was sealed with another half. */
async function unseal(sealed: string, half: Uint8Array<ArrayBuffer>) {
  const bytes = fromText(sealed);
  const { subtle } = crypto;
  const own = await subtle.importKey("raw", half, "HKDF", false, ["deriveKey"]);
  const key = await subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: encode(""), info: encode("combination") },
    own,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"],
  );
  const iv = bytes.slice(0, NONCE);
  const text = await subtle.decrypt({ name: "AES-GCM", iv }, key, bytes.slice(NONCE));
  return new TextDecoder().decode(text).trim();
}

/** Whether a statement was signed by him. */
export async function isProven(statement: string, proof: string) {
  try {
    const key = await crypto.subtle.importKey("jwk", PUBLIC, CURVE, false, ["verify"]);
    return await crypto.subtle.verify(SIGNATURE, key, fromText(proof), encode(statement));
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

const encode = (text: string) => new TextEncoder().encode(text);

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
