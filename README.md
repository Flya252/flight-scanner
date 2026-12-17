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
| `TRAVELPAYOUTS_MARKER` | Your Travelpayouts partner ID, added to every Aviasales booking link so you earn commission | Links work, no commission |
| `APP_PASSCODE` | Passcode to open the site (leave unset for a public site) | Site is open to anyone |
| `LIVE_CHECKS_PER_VISITOR_DAILY` | Live checks each visitor gets per day (default 3) | |
| `LIVE_CHECKS_DAILY_CAP` | Live checks for everyone per day (default 8, so 250/month lasts) | |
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

Deployed by Cloudflare Workers Builds from the GitHub repo's `main` branch.

Dashboard settings (Workers & Pages → Create → Import a repository):
- Project/Worker name: `flight-scanner` (must match `name` in `wrangler.jsonc`)
- Build command: `npx opennextjs-cloudflare build`
- Deploy command: `npx opennextjs-cloudflare deploy`
- Root directory: `/`

Secrets: Worker → Settings → Variables and Secrets → Add → type **Secret**:
`TRAVELPAYOUTS_TOKEN`, `TRAVELPAYOUTS_MARKER`, `SERPAPI_KEY`, and optionally `APP_PASSCODE`.
Live checks are shared fairly: per-visitor and daily limits (best-effort, counted per Cloudflare data centre),
and SerpApi's own monthly quota is the hard cap.

Manual deploy instead: `CLOUDFLARE_API_TOKEN=... npm run deploy`.

Airport data comes from OpenFlights (`node scripts/build-airports.mjs` rebuilds it).
