import { iceServers } from "@/server/ice";
import {
  closeRoom,
  findRoom,
  isHost,
  noRoom,
  notAllowed,
  reply,
  replyNothing,
} from "@/server/rooms";

/** Is there such a room? */
export async function GET(_: Request, { params }: RouteContext<"/api/rooms/[code]">) {
  const { code } = await params;
  if (!(await findRoom(code))) return noRoom();
  return reply({ iceServers: await iceServers() });
}

/** The host has company, or doesn't want any. */
export async function DELETE(request: Request, { params }: RouteContext<"/api/rooms/[code]">) {
  const { code } = await params;
  const room = await findRoom(code);
  if (!room) return replyNothing();
  if (!isHost(request, room)) return notAllowed();
  await closeRoom(code);
  return replyNothing();
}
