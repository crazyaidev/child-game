import {
  findAnswer,
  findRoom,
  isHost,
  leaveAnswer,
  noRoom,
  notAllowed,
  notUnderstood,
  readBody,
  reply,
  replyNothing,
} from "@/server/rooms";

type Context = RouteContext<"/api/rooms/[code]/answer">;

/** The guest asks whether the host has answered him. */
export async function GET(request: Request, { params }: Context) {
  const { code } = await params;
  const ticket = new URL(request.url).searchParams.get("ticket") ?? "";
  const sdp = await findAnswer(ticket);
  if (sdp) return reply({ sdp });
  // the room closes as soon as somebody is in, so whoever still waits was too late
  return (await findRoom(code)) ? replyNothing() : noRoom();
}

/** The host answers a guest. */
export async function POST(request: Request, { params }: Context) {
  const { code } = await params;
  const room = await findRoom(code);
  if (!room) return noRoom();
  if (!isHost(request, room)) return notAllowed();
  const body = await readBody(request);
  if (!body?.ticket) return notUnderstood();
  await leaveAnswer(body.ticket, body.sdp);
  return replyNothing();
}
