/* Finding each other: the host opens a room, the guest leaves an offer in it, the host answers. */

export type RoomProblem =
  /** The code is wrong, or the room was closed. */
  | "no-room"
  /** The server can't be reached, or doesn't work. */
  | "no-server";

export class RoomError extends Error {
  constructor(readonly problem: RoomProblem) {
    super(problem);
  }
}

export interface Room {
  code: string;
  key: string;
  iceServers: RTCIceServer[];
}
export interface Offer {
  ticket: string;
  sdp: string;
}

const CODE_LETTERS = /[^BCDFGHJKMNPQRSTVWXYZ]/g;
export const CODE_LENGTH = 5;
/** Whatever somebody typed or pasted, as a code. */
export const cleanCode = (text: string) =>
  text.toUpperCase().replace(CODE_LETTERS, "").slice(0, CODE_LENGTH);

async function ask(
  path: string,
  { key, body, ...init }: RequestInit & { key?: string; body?: string } = {},
) {
  const headers = new Headers();
  if (key) headers.set("authorization", `Bearer ${key}`);
  if (body) headers.set("content-type", "application/json");
  let response: Response;
  try {
    response = await fetch(`/api/rooms${path}`, { ...init, body, headers, cache: "no-store" });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new RoomError("no-server");
  }
  if (response.status === 404) throw new RoomError("no-room");
  if (!response.ok) throw new RoomError("no-server");
  return response;
}

export async function openRoom(signal: AbortSignal): Promise<Room> {
  return (await ask("", { method: "POST", signal })).json();
}

/** Lets nobody else in. It also works while the page is closing. */
export function closeRoom({ code, key }: Room) {
  ask(`/${code}`, { method: "DELETE", key, keepalive: true }).catch(() => {});
}

export async function lookIntoRoom(
  code: string,
  signal: AbortSignal,
): Promise<Pick<Room, "iceServers">> {
  return (await ask(`/${code}`, { signal })).json();
}

/** Waits until somebody new knocks. */
export function waitForOffer({ code, key }: Room, lastTicket: string, signal: AbortSignal) {
  return keepAsking<Offer>(
    `/${code}/offer`,
    { key, signal },
    ({ ticket }) => ticket !== lastTicket,
  );
}

export async function sendOffer(code: string, sdp: string, signal: AbortSignal): Promise<string> {
  const body = JSON.stringify({ sdp });
  const response = await ask(`/${code}/offer`, { method: "POST", body, signal });
  return ((await response.json()) as { ticket: string }).ticket;
}

export async function sendAnswer({ code, key }: Room, answer: Offer, signal: AbortSignal) {
  const body = JSON.stringify(answer);
  await ask(`/${code}/answer`, { method: "POST", key, body, signal });
}

export async function waitForAnswer(code: string, ticket: string, signal: AbortSignal) {
  const path = `/${code}/answer?ticket=${encodeURIComponent(ticket)}`;
  return (await keepAsking<{ sdp: string }>(path, { signal })).sdp;
}

/** The room counts as closed when it is missing this many times in a row. */
const REALLY_GONE = 3;
/** The server counts as down after this many failures in a row. */
const REALLY_DOWN = 6;

/** Asks again and again until there is an answer. A failure now and then doesn't matter. */
async function keepAsking<T>(
  path: string,
  init: { key?: string; signal: AbortSignal },
  isIt: (answer: T) => boolean = () => true,
): Promise<T> {
  const started = performance.now();
  let missing = 0;
  let failures = 0;
  for (;;) {
    try {
      const response = await ask(path, init);
      missing = failures = 0;
      if (response.status !== 204) {
        const answer = (await response.json()) as T;
        if (isIt(answer)) return answer;
      }
    } catch (error) {
      if (init.signal.aborted) throw error;
      const gone = error instanceof RoomError && error.problem === "no-room";
      if (gone ? ++missing >= REALLY_GONE : ++failures >= REALLY_DOWN) throw error;
    }
    const waited = performance.now() - started;
    await pause(waited < 60_000 ? 1000 : waited < 300_000 ? 2000 : 4000, init.signal);
  }
}

/** Waits a while, or until the page is looked at again: a phone puts pages in the background to sleep. */
function pause(milliseconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const done = () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", done);
      signal.removeEventListener("abort", stop);
      resolve();
    };
    const stop = () => {
      done();
      reject(signal.reason);
    };
    const timer = window.setTimeout(done, milliseconds);
    document.addEventListener("visibilitychange", done);
    if (signal.aborted) stop();
    else signal.addEventListener("abort", stop);
  });
}
