import { connection } from "next/server";
import { getDeadline, upgradeWebSocket } from "@vercel/functions";
import { welcome } from "@/server/relay";

/** Far more than one packet of a match, or one message. */
const MOST_BYTES = 16_000;

/**
 * Holds a line open for a browser that can't reach the other one directly. This needs a host that lets functions
 * answer WebSockets, as Vercel does.
 */
export async function GET(request: Request) {
  await connection();
  if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
    return new Response("Only for WebSockets", { status: 426, headers: { upgrade: "websocket" } });
  }
  const deadline = getDeadline();
  return upgradeWebSocket((socket) => welcome(socket, deadline), { maxPayload: MOST_BYTES });
}
