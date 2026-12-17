# Flight Scanner

Personal flight search for Brisbane-based trips, with three things Skyscanner doesn't do well:

- **Multi-airport search**: several From and To airports in one go (e.g. BNE + OOL → SYD + MEL).
- **Explore**: every destination from your airport(s) over the next 30, 60 or 90 days, cheapest first.
- **Stopover finder**: keep your leave and arrive-by dates and find a cheap city to stop in on the way.

Prices come from the free Travelpayouts (Aviasales) data API and are "found recently" (cached).
A **Check live price** button uses SerpApi's Google Flights API (free 250 searches/month) on demand.

Design: `docs/flight-scanner-design.md`.

## Settings (secrets)

| Name | What | Without it |
|---|---|---|
| `TRAVELPAYOUTS_TOKEN` | Travelpayouts API token (free account) | Demo prices are shown |
| `SERPAPI_KEY` | SerpApi key (free plan) | Live price button is disabled |
| `APP_PASSCODE` | Passcode to open the site | Site is open to anyone with the link |
| `DEMO_DATA=1` | Force demo prices | |

Never commit these. Locally put them in `.dev.vars` (git-ignored). On Cloudflare:
`npx wrangler secret put TRAVELPAYOUTS_TOKEN` (and the others).

## Develop

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests (Vitest)
npm run preview    # build and run in the Cloudflare Workers runtime locally
```

## Deploy (Cloudflare Workers, free plan)

```bash
export CLOUDFLARE_API_TOKEN=...   # "Edit Cloudflare Workers" token
export CLOUDFLARE_ACCOUNT_ID=...
npm run deploy
```

Airport data comes from OpenFlights (`node scripts/build-airports.mjs` rebuilds it).
