# The rooms

`rooms.js` is a Cloudflare Worker with one Durable Object for each room of Play together. Up to 4 players a room.

## On this computer

```
npm run rooms      # the rooms, on port 8787
npm run dev        # the game; it looks for the rooms on port 8787 of the same computer
```

Checks: `node team/tools/rooms-check.mjs` (the rules), `node team/tools/rooms-net.mjs` (two real games; `RELAY=1`: with no straight link).

## Online (free)

1. A Cloudflare account on the **Workers Free** plan. No card is needed for it; do not move it to Workers Paid.
2. `npx wrangler login`, then `npx wrangler deploy --config server/wrangler.jsonc` (with more than one account: `CLOUDFLARE_ACCOUNT_ID=...` before it). It prints the address of the rooms.
3. In `wrangler.jsonc`, set `ORIGINS` to the address of the game (`https://...`, commas between several) and deploy again, so other sites cannot use up the free allowance.
4. The address of the rooms is in `.env.production` (`VITE_ROOMS_URL`); if it changes, change it there and publish the game again.

Above the free allowance of a day (100,000 requests, 13,000 GB-s) Cloudflare answers with errors until 00:00 UTC; it does not charge. Friends linked straight to each other keep playing meanwhile.

`functions/api/turn.js` (Cloudflare's TURN relay) is no longer used by the game.
