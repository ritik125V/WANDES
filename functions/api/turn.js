// Cloudflare Pages Function: GET /api/turn hands a player short-lived relay (TURN) logins, so two players on
// different networks can connect when their routers block a direct link (mobile data, shared public addresses).
// The TURN key's secret stays here on the server; the browser only ever sees logins that expire in a few hours.
// Set in the Pages project (Settings, Variables and Secrets): TURN_KEY_ID, and TURN_KEY_API_TOKEN as a secret.
const TTL = 6 * 3600;

export async function onRequestGet({ request, env }) {
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  // only the game's own pages may ask (a light guard: it stops other sites from using our relay through a browser)
  const url = new URL(request.url), from = request.headers.get('origin') || request.headers.get('referer') || '';
  if (from && new URL(from).host !== url.host) return json({ iceServers: [], error: 'forbidden' }, 403);
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return json({ iceServers: [], error: 'relay not configured' }, 503);
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ ttl: TTL }),
    });
    if (!r.ok) return json({ iceServers: [], error: 'relay service ' + r.status }, 502);
    const { iceServers } = await r.json();
    return json({ iceServers, ttl: TTL });
  } catch (e) {
    return json({ iceServers: [], error: 'relay service unreachable' }, 502);
  }
}
