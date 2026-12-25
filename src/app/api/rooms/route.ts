import { iceServers } from "@/server/ice";
import { openRoom, reply } from "@/server/rooms";

/** Opens a room. Only whoever has the key can answer the people who knock. */
export async function POST() {
  try {
    const [room, servers] = await Promise.all([openRoom(), iceServers()]);
    return reply({ ...room, iceServers: servers }, 201);
  } catch (error) {
    console.error(error);
    return reply({ error: "No room can be opened right now" }, 503);
  }
}
