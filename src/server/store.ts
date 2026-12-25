import { getCache } from "@vercel/functions";

/** Somewhere to leave a note for the other player's browser, for a while. */
interface Store {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
}

/** How long a room can wait for somebody, in seconds. */
export const ROOM_LIFE = 30 * 60;
const PREFIX = "bear-hoodie-brawl:";

/** A Redis database, as Vercel's marketplace sets it up. It is used when its two variables are there. */
function redis(url: string, token: string): Store {
  const run = async (...command: (string | number)[]) => {
    const response = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify(command),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Redis answered ${response.status}`);
    return ((await response.json()) as { result: string | null }).result;
  };
  return {
    get: async (key) => JSON.parse((await run("GET", PREFIX + key)) ?? "null"),
    set: async (key, value) =>
      void (await run("SET", PREFIX + key, JSON.stringify(value), "EX", ROOM_LIFE)),
    delete: async (key) => void (await run("DEL", PREFIX + key)),
  };
}

/** The cache that all functions of a Vercel deployment share. It needs no setting up. */
function vercelCache(): Store {
  const cache = getCache();
  return {
    get: (key) => cache.get(PREFIX + key),
    set: (key, value) => cache.set(PREFIX + key, value, { ttl: ROOM_LIFE, name: "room" }),
    delete: (key) => cache.delete(PREFIX + key),
  };
}

/** This server's own memory, for playing on your own computer or on a single server. */
function memory(): Store {
  const kept = new Map<string, { value: unknown; until: number }>();
  return {
    get: async (key) => {
      const entry = kept.get(key);
      return entry && entry.until > Date.now() ? entry.value : null;
    },
    set: async (key, value) => {
      const now = Date.now();
      for (const [old, { until }] of kept) if (until < now) kept.delete(old);
      kept.set(key, { value, until: now + ROOM_LIFE * 1000 });
    },
    delete: async (key) => void kept.delete(key),
  };
}

function open(): Store {
  const { env } = process;
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return redis(url, token);
  return env.VERCEL || env.VERCEL_REGION ? vercelCache() : memory();
}

// every route is bundled on its own, so the memory they share hangs on the global object
const shared = globalThis as { roomStore?: Store };
export const store = () => (shared.roomStore ??= open());
