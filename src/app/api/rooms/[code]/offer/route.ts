import {
  findOffer,
  findRoom,
  isHost,
  leaveOffer,
  noRoom,
  notAllowed,
  notUnderstood,
  readBody,
  reply,
  replyNothing,
} from "@/server/rooms";

type Context = RouteContext<"/api/rooms/[code]/offer">;

/** The host asks whether somebody has knocked. */
export async function GET(request: Request, { params }: Context) {
  const { code } = await params;
  const room = await findRoom(code);
  if (!room) return noRoom();
  if (!isHost(request, room)) return notAllowed();
  const offer = await findOffer(code);
  return offer ? reply(offer) : replyNothing();
}

/** A guest knocks. With the ticket he can ask for the answer. */
export async function POST(request: Request, { params }: Context) {
  const { code } = await params;
  if (!(await findRoom(code))) return noRoom();
  const body = await readBody(request);
  if (!body) return notUnderstood();
  return reply({ ticket: await leaveOffer(code, body.sdp) }, 201);
}
