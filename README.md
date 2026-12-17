# Flight Scanner

Personal flight search for Brisbane-based trips, with three things Skyscanner doesn't do well:

- **Multi-airport search**: several From and To airports in one go (e.g. BNE + OOL → SYD + MEL).
- **Explore**: every destination from your airport(s) over the next 30, 60 or 90 days, cheapest first.
- **Stopover finder**: keep your leave and arrive-by dates and find a cheap city to stop in on the way.

Every search is a live Google Flights search through SerpApi (free plan: 250 searches a month).
When they run out, the site says so until the plan renews. Each search uses:
- Search: 1 per day searched (± 1 day = 3). To: Everywhere: 1 per From airport.
- Explore: 1 per From airport. Stopover: 4 (1 explore + 3 second flights).
- "Compare booking sites" on a flight: 1. The same search within 30 minutes is free.

Design: `docs/flight-scanner-design.md`.

## Settings (secrets)

| Name | What | Without it |
|---|---|---|
| `SERPAPI_KEY` | SerpApi key (free plan) | Searches show a set-up message |
| `APP_PASSCODE` | Passcode to open the site (leave unset for a public site) | Site is open to anyone |

Never commit these. Locally put them in `.dev.vars` (git-ignored). On Cloudflare:
`npx wrangler secret put SERPAPI_KEY` (and `APP_PASSCODE` if wanted).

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
`SERPAPI_KEY`, and optionally `APP_PASSCODE`.
Searches stop when SerpApi's free monthly quota runs out, so they never cost money.

Manual deploy instead: `CLOUDFLARE_API_TOKEN=... npm run deploy`.

Airport data comes from OpenFlights (`node scripts/build-airports.mjs` rebuilds it).
