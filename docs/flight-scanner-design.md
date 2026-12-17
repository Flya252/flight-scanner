# Flight Scanner: design (approved 17 Dec 2026)

## Why
Josh (Brisbane) wants a Skyscanner-style flight search site, web first, Android later, with features Skyscanner doesn't do well. Free data sources only. Personal use for now; keep it easy to open to other users later.

## Must-have features
1. **Multi-airport search**: several From and To airports in one search (e.g. BNE + OOL + MCY to SYD + MEL). Results merged and labelled by airport.
2. **Explore from**: pick one or more origin airports and a window of 30, 60 or 90 days; see every destination with its cheapest fare, sorted by price; click through to dates.
3. **Stopover finder**: A to B with a depart date and arrive-by date (+/- flex days) and optional stopover length (min/max nights). Returns ranked stopover cities with both flights and total price.

## Non-goals (for now)
In-app booking and payments, accounts, price alerts, the return leg of a stopover trip (use a normal search), Android app.

## Data (free only)
- **Travelpayouts / Aviasales Data API** (free, affiliate token): cached prices. Powers search results, Explore (origin-only queries), price calendar and stopover candidates. Prices shown as "found recently".
- **SerpApi Google Flights** (free 250 searches/month): only behind a "Check live price" button. Button disables when the monthly quota is used; never billed.
- Booking: link out to airline/agent (Aviasales affiliate links).

## Approaches considered
- Live-fare API for everything (Ignav/Duffel): accurate but Explore alone would cost ~US$18 per click. Rejected: not free.
- Scraping Google Flights directly: free but against Google's terms, fragile, blocked on servers. Rejected.
- **Chosen:** cached free data for everything, SerpApi free tier for on-demand live checks.

## Build
- Next.js + TypeScript, deployed on Cloudflare Workers free plan via the OpenNext adapter (@opennextjs/cloudflare). Free plan limits: 3 MiB compressed Worker, 100k requests/day.
- The app's own backend (API routes) calls Travelpayouts/SerpApi, keeps keys secret, caches responses, and counts SerpApi usage. Same backend serves the Android app later.
- Stopover finder: curated hub list (SIN, BKK, KUL, DPS, HKG, TYO/HND/NRT, DXB, DOH, AUH, IST, etc.) filtered by rough geography between A and B; fetch cached A->hub and hub->B prices; combine pairs that fit the dates and stay length; rank by total.
- Currency AUD, AU market.
- Personal for now: one shared passcode in front of the site so strangers can't use up the SerpApi quota. No user accounts yet, but keep per-user data (saved searches etc.) out of the MVP so accounts can be added cleanly later.

## Build order
1. Normal search with multi-airport. 2. Explore 30/60/90. 3. Stopover finder. Each usable on its own.

## Risks
- Travelpayouts coverage of Australian routes may be thin. Test first with a quick throwaway check.
- Stopover legs are separate tickets: show a warning about missed connections.
- Cached prices can be stale: label clearly, offer live check.

## Left to the builder
UI layout and styling, caching durations, hub list details, filter set (price, stops, airline, times).


## Update (17 Dec 2026)
At Josh's request the app no longer uses Travelpayouts/Aviasales (no saved prices, no affiliate links). Every search is live Google Flights / Google Travel Explore through SerpApi's free plan; when the monthly quota is used up the site shows a clear message instead of other prices.
