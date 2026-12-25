/** They only tell a browser which address it has on the internet. */
const STUN: RTCIceServer = {
  urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"],
};
/** A relay's password is good for this long, in seconds: more than an evening. */
const RELAY_LIFE = 6 * 60 * 60;

/**
 * The servers that help two browsers reach each other. Behind some strict networks a direct way doesn't exist. For
 * those, a relay from Cloudflare can pass the packets on: it is used when its two variables are set.
 */
export async function iceServers(): Promise<RTCIceServer[]> {
  const { CLOUDFLARE_TURN_KEY_ID: id, CLOUDFLARE_TURN_KEY_API_TOKEN: token } = process.env;
  if (!id || !token) return [STUN];
  try {
    const response = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`,
      {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ ttl: RELAY_LIFE }),
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      },
    );
    if (!response.ok) throw new Error(`Cloudflare answered ${response.status}`);
    const { iceServers } = (await response.json()) as { iceServers: RTCIceServer[] };
    // browsers block port 53 and then wait for it in vain
    return iceServers.map(({ urls, ...server }) => ({
      ...server,
      urls: [urls].flat().filter((url) => !url.includes(":53?") && !url.endsWith(":53")),
    }));
  } catch (error) {
    // most people get through without
    console.error(error);
    return [STUN];
  }
}
