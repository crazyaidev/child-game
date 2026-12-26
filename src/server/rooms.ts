import { store } from "./store";

/*
 * Two browsers play directly with each other. To find each other they need one exchange first: the guest leaves an
 * offer in the room, and the host answers it. Only when their networks don't let them through, the site passes the
 * match on, see `relay.ts`.
 */

/** Without vowels no code is a word, and without I, L and O none is hard to read out. */
const LETTERS = "BCDFGHJKMNPQRSTVWXYZ";
const CODE_LENGTH = 5;
/** Session descriptions are 1 to 3 kB. */
const MOST_BYTES = 16_000;

interface Room {
  /** Only the host knows it. */
  key: string;
}
interface Offer {
  ticket: string;
  sdp: string;
}

export async function openRoom() {
  const code = randomCode();
  const key = crypto.randomUUID();
  await keep(`room:${code}`, { key } satisfies Room);
  return { code, key };
}

/** A cache can fail without a word. So whatever is written gets looked up, and written again if it isn't there. */
async function keep(name: string, value: unknown) {
  for (let attempt = 0; attempt < 3; attempt++) {
    await store().set(name, value);
    if (await find(name)) return;
  }
  throw new Error("Nothing can be kept right now");
}

/** For the same reason, something that seems to be missing gets a second look. */
async function find<T>(name: string) {
  const found = await store().get(name);
  if (found) return found as T;
  await new Promise((resolve) => setTimeout(resolve, 60));
  return (await store().get(name)) as T | null;
}

function randomCode() {
  const numbers = crypto.getRandomValues(new Uint32Array(CODE_LENGTH));
  return [...numbers].map((number) => LETTERS[number % LETTERS.length]).join("");
}

export const findRoom = (code: string) => find<Room>(`room:${code}`);

export async function closeRoom(code: string) {
  await Promise.all([store().delete(`room:${code}`), store().delete(`offer:${code}`)]);
}

/** The host only ever looks at the newest offer, so somebody whose first try failed can just try again. */
export async function leaveOffer(code: string, sdp: string) {
  const ticket = crypto.randomUUID();
  // the host may use the ticket as soon as he sees it
  await keep(`line:${ticket}`, true);
  await keep(`offer:${code}`, { ticket, sdp } satisfies Offer);
  return ticket;
}

export const leaveAnswer = (ticket: string, sdp: string) => keep(`answer:${ticket}`, sdp);

// these two are asked for again and again anyway
export const findOffer = async (code: string) =>
  (await store().get(`offer:${code}`)) as Offer | null;
export const findAnswer = async (ticket: string) =>
  (await store().get(`answer:${ticket}`)) as string | null;

/** Whether these two may use the way round. Whoever has a ticket got it here. */
export const isLine = async (ticket: string) => (await find<true>(`line:${ticket}`)) === true;

/** A long evening shouldn't end because the ticket has. */
export const renewLine = (ticket: string) =>
  store()
    .set(`line:${ticket}`, true)
    .catch((error: unknown) => console.error(error));

/* ---------------- requests and responses ---------------- */

/** Reads the session description a browser sends, if it is one. */
export async function readBody(request: Request) {
  const text = await request.text();
  if (text.length > MOST_BYTES) return null;
  try {
    const body = JSON.parse(text) as Partial<Record<"sdp" | "ticket", unknown>> | null;
    const { sdp, ticket } = body ?? {};
    if (typeof sdp !== "string" || !sdp.startsWith("v=0") || !sdp.includes("m=application")) {
      return null;
    }
    return { sdp, ticket: typeof ticket === "string" ? ticket : "" };
  } catch {
    return null;
  }
}

export const isHost = (request: Request, room: Room) =>
  request.headers.get("authorization") === `Bearer ${room.key}`;

const headers = { "cache-control": "no-store" };
export const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
export const replyNothing = () => new Response(null, { status: 204, headers });
export const noRoom = () => reply({ error: "There is no such room" }, 404);
export const notAllowed = () => reply({ error: "Only the host can do that" }, 403);
export const notUnderstood = () => reply({ error: "That isn't a session description" }, 400);
