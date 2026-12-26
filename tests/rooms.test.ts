import { beforeEach, expect, test, vi } from "vitest";
import * as rooms from "@/app/api/rooms/route";
import * as room from "@/app/api/rooms/[code]/route";
import * as answers from "@/app/api/rooms/[code]/answer/route";
import * as offers from "@/app/api/rooms/[code]/offer/route";

const SDP = "v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n";
const URL = "https://game.test/api/rooms";

type Handler = (
  request: Request,
  context: { params: Promise<{ code: string }> },
) => Promise<Response>;

const ask = (handler: Handler, code: string, init: RequestInit = {}, query = "") =>
  handler(new Request(`${URL}/${code}${query}`, init), { params: Promise.resolve({ code }) });
const as = (key: string) => ({ headers: { authorization: `Bearer ${key}` } });
const post = (body: unknown, init: RequestInit = {}) => ({
  ...init,
  method: "POST",
  body: JSON.stringify(body),
});

const open = async () =>
  (await (await rooms.POST()).json()) as { code: string; key: string; iceServers: object[] };

beforeEach(() => {
  vi.unstubAllEnvs();
});

test("a guest and a host find each other", async () => {
  const { code, key, iceServers } = await open();
  expect(code).toMatch(/^[BCDFGHJKMNPQRSTVWXYZ]{5}$/);
  expect(iceServers.length).toBeGreaterThan(0);
  expect((await ask(room.GET, code)).status).toBe(200);
  expect((await ask(offers.GET, code, as(key))).status).toBe(204);

  const { ticket } = await (await ask(offers.POST, code, post({ sdp: SDP }))).json();
  expect(await (await ask(offers.GET, code, as(key))).json()).toEqual({ ticket, sdp: SDP });
  expect((await ask(answers.GET, code, {}, `?ticket=${ticket}`)).status).toBe(204);

  const answer = { ticket, sdp: `${SDP}a=mid:0` };
  expect((await ask(answers.POST, code, post(answer, as(key)))).status).toBe(204);
  const found = await ask(answers.GET, code, {}, `?ticket=${ticket}`);
  expect(await found.json()).toEqual({ sdp: answer.sdp });
  expect(found.headers.get("cache-control")).toBe("no-store");
});

test("only the host sees who knocks, answers, and closes the room", async () => {
  const { code, key } = await open();
  expect((await ask(offers.GET, code)).status).toBe(403);
  expect((await ask(offers.GET, code, as("somebody else"))).status).toBe(403);
  expect((await ask(answers.POST, code, post({ ticket: "t", sdp: SDP }))).status).toBe(403);
  expect((await ask(room.DELETE, code)).status).toBe(403);
  expect((await ask(room.GET, code)).status).toBe(200);

  expect((await ask(room.DELETE, code, as(key))).status).toBe(204);
  expect((await ask(room.GET, code)).status).toBe(404);
  expect((await ask(offers.POST, code, post({ sdp: SDP }))).status).toBe(404);
});

test("nonsense stays out", async () => {
  const { code } = await open();
  expect((await ask(room.GET, "ZZZZZ")).status).toBe(404);
  for (const sdp of ["", "hello", 5, null, `v=0 m=application ${"x".repeat(20_000)}`]) {
    expect((await ask(offers.POST, code, post({ sdp }))).status).toBe(400);
  }
  expect((await ask(offers.POST, code, { method: "POST", body: "{" })).status).toBe(400);
});

test("rooms can live in a Redis database", async () => {
  vi.stubEnv("KV_REST_API_URL", "https://redis.test");
  vi.stubEnv("KV_REST_API_TOKEN", "secret");
  Reflect.deleteProperty(globalThis, "roomStore");
  const kept = new Map<string, string>();
  const lives: unknown[] = [];
  const fetched = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    expect(url).toBe("https://redis.test");
    expect(new Headers(init!.headers).get("authorization")).toBe("Bearer secret");
    const [command, key, value, ...rest] = JSON.parse(String(init!.body)) as string[];
    if (command === "SET") {
      kept.set(key, value);
      lives.push(rest);
      return Response.json({ result: "OK" });
    }
    if (command === "DEL") return Response.json({ result: Number(kept.delete(key)) });
    return Response.json({ result: kept.get(key) ?? null });
  });

  const { code, key } = await open();
  expect(lives).toEqual([["EX", 1800]]);
  const { ticket } = await (await ask(offers.POST, code, post({ sdp: SDP }))).json();
  expect(await (await ask(offers.GET, code, as(key))).json()).toEqual({ ticket, sdp: SDP });
  await ask(room.DELETE, code, as(key));
  // only the ticket stays, for a match that has to go round by the site
  expect([...kept.keys()]).toEqual([expect.stringContaining("line:")]);

  fetched.mockRestore();
  Reflect.deleteProperty(globalThis, "roomStore");
});

test("when nothing can be kept, no room opens", async () => {
  const forgetful = { get: async () => null, set: async () => {}, delete: async () => {} };
  Reflect.set(globalThis, "roomStore", forgetful);
  const complained = vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await rooms.POST()).status).toBe(503);
  complained.mockRestore();
  Reflect.deleteProperty(globalThis, "roomStore");
});

test("a relay is used when it is set up, and left out when it doesn't answer", async () => {
  vi.stubEnv("CLOUDFLARE_TURN_KEY_ID", "id");
  vi.stubEnv("CLOUDFLARE_TURN_KEY_API_TOKEN", "token");
  const relay = {
    urls: [
      "turn:turn.cloudflare.com:3478?transport=udp",
      "turn:turn.cloudflare.com:53?transport=udp",
    ],
    username: "u",
    credential: "c",
  };
  const fetched = vi.spyOn(globalThis, "fetch");
  fetched.mockResolvedValueOnce(Response.json({ iceServers: [relay] }, { status: 201 }));
  expect((await open()).iceServers).toEqual([{ ...relay, urls: [relay.urls[0]] }]);

  const complained = vi.spyOn(console, "error").mockImplementation(() => {});
  fetched.mockResolvedValueOnce(new Response("no", { status: 500 }));
  expect(JSON.stringify((await open()).iceServers)).toContain("stun:");
  expect(complained).toHaveBeenCalled();
});
