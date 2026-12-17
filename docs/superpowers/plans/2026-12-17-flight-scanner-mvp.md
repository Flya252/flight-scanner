# Flight Scanner MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A personal Next.js site with multi-airport flight search, Explore (30/60/90 days) and a Stopover finder, on free data.

**Architecture:** Pure domain modules in `src/lib` take a `FareProvider` (injected), so all logic is unit-tested against fixtures. `src/lib/providers/travelpayouts.ts` and `serpapi.ts` are the only network code. Next.js route handlers in `src/app/api/*` wire providers to domain modules; React pages call those routes. A `proxy.ts` passcode gate protects everything when `APP_PASSCODE` is set.

**Tech Stack:** Cloudflare Workers via @opennextjs/cloudflare, Next.js 16 (App Router, TypeScript), Vitest, plain CSS modules. Node 22.

**Spec:** `docs/flight-scanner-design.md`

## Global Constraints
- Free APIs only: Travelpayouts Aviasales Data API v3 (`TRAVELPAYOUTS_TOKEN`), SerpApi Google Flights (`SERPAPI_KEY`, free 250/month).
- Prices in AUD; Travelpayouts `market=au`, `currency=aud`; SerpApi `currency=AUD`, `gl=au`, `hl=en`.
- Cached prices labelled "found recently"; live prices labelled "live".
- Live check disabled when SerpApi `plan_searches_left` is 0. Never call SerpApi automatically.
- Stopover results show a separate-tickets warning.
- Secrets only server-side. No secret ever in client bundles or URLs sent to the browser.
- Passcode gate on all pages and API routes when `APP_PASSCODE` is set.

## Review Focus
1. Lowercase / spaced / duplicated airport input ("bne, ool ,BNE") normalises to `["BNE","OOL"]`; invalid codes give a clear 400, not a crash.
2. A provider error or empty data for one origin/destination pair must not fail the whole multi-airport search; other pairs still return.
3. Explore window crossing a month boundary (e.g. 17 Dec + 30 days) queries both months and drops fares outside the window.
4. Stopover with origin == destination, arrive-by before depart, or minNights > maxNights returns 400.
5. Missing API keys return a 503 with a readable message, not a 500 stack.

---

### Task 1: Scaffold, types, airport data, input parsing
**Files:** create app via `create-next-app` (TS, App Router, src dir, no Tailwind, ESLint); `vitest.config.ts`; `src/lib/types.ts`; `scripts/build-airports.mjs`; `src/data/airports.json`; `src/lib/airports.ts`; test `src/lib/airports.test.ts`.
**Produces:**
- `type FareOption = { id: string; source: 'cached'|'live'; origin: string; destination: string; departAt: string; returnAt?: string; price: number; airline: string; flightNumber?: string; stops: number; durationMin?: number; bookingUrl: string; foundAt?: string }`
- `interface FareQuery { origin: string; destination?: string; departMonthOrDate: string; returnMonthOrDate?: string; oneWay: boolean; direct?: boolean; limit?: number }`
- `interface FareProvider { pricesForDates(q: FareQuery): Promise<FareOption[]> }`
- `parseAirportList(input: string): string[]` (uppercase, trim, dedupe, throws `InputError` on non-`[A-Z]{3}`), `getAirport(code): Airport|undefined`, `searchAirports(text, limit=8): Airport[]`, `distanceKm(a: string, b: string): number|undefined`; `class InputError extends Error`.
- `airports.json` generated from OpenFlights `airports.dat` (IATA, name, city, country, lat, lon; IATA rows only).
- [ ] Tests: `parseAirportList("bne, ool ,BNE")` → `["BNE","OOL"]`; `"BN1"` throws InputError; `getAirport("BNE")?.city` === "Brisbane"; `distanceKm("BNE","SYD")` between 700 and 800; `searchAirports("bris")[0].iata` === "BNE".
- [ ] Implement, run `npx vitest run`, commit.

### Task 2: Travelpayouts provider
**Files:** `src/lib/providers/travelpayouts.ts`, fixture `src/lib/providers/__fixtures__/tp-prices.json`, test `travelpayouts.test.ts`.
**Produces:** `createTravelpayoutsProvider(token: string, fetchFn = fetch): FareProvider`; `buildPricesForDatesUrl(q: FareQuery, token: string): string`; `class ProviderError`.
- URL: `https://api.travelpayouts.com/aviasales/v3/prices_for_dates` with origin, destination (omitted when absent), departure_at, return_at, one_way, direct, currency=aud, market=au, sorting=price, limit (default 100, max 1000), token.
- Map `origin_airport ?? origin` etc.; `bookingUrl = "https://www.aviasales.com" + link`; `stops = transfers`; `source='cached'`; `id = origin-dest-departure_at-airline-flight_number`.
- [ ] Tests: URL contains `currency=aud`, `market=au`, omits `destination` when undefined; fixture maps to FareOption with correct price/stops/bookingUrl; non-200 or `success:false` throws ProviderError.
- [ ] Implement, run, commit.

### Task 3: Multi-airport search
**Files:** `src/lib/search.ts`, test.
**Produces:** `multiSearch(p: { origins: string[]; destinations: string[]; departDate: string; returnDate?: string; flexDays?: number; directOnly?: boolean }, provider: FareProvider): Promise<{ results: FareOption[]; errors: { pair: string; message: string }[] }>`
- Max 4 origins × 4 destinations (InputError otherwise). One query per pair per month touched by `departDate ± flexDays`; filter to that date window; dedupe by id; sort by price asc.
- [ ] Tests (fake provider): merges BNE+OOL→SYD sorted; one pair throwing still returns others with `errors` length 1; flexDays=0 drops other dates; flex window crossing month queries 2 months.
- [ ] Implement, run, commit.

### Task 4: Explore
**Files:** `src/lib/explore.ts`, test.
**Produces:** `explore(p: { origins: string[]; days: 30|60|90; today: string; directOnly?: boolean }, provider): Promise<{ destinations: { destination: string; cheapest: FareOption; fareCount: number }[]; errors: ... }>`
- Origin-only queries (`destination` undefined, limit 1000) for each month in [today, today+days]; keep fares in window; group by destination; cheapest per destination; sort by price.
- [ ] Tests: 17 Dec + 30 days queries 2026-12 and 2027-01; fare on 2027-01-20 excluded; group keeps cheapest; days not in {30,60,90} throws InputError.
- [ ] Implement, run, commit.

### Task 5: Stopover finder
**Files:** `src/data/hubs.ts` (list of hub IATA codes: SIN, KUL, BKK, DPS, CGK, MNL, HKG, TPE, ICN, NRT, HND, KIX, PEK, PVG, CAN, DXB, DOH, AUH, IST, DEL, BOM, CMB, MLE, NAN, AKL, HNL, LAX, SFO, YVR, JNB), `src/lib/stopover.ts`, test.
**Produces:** `findStopovers(p: { origin: string; destination: string; departDate: string; arriveBy: string; flexDays: number; minNights: number; maxNights: number }, provider, hubs = HUBS): Promise<{ options: StopoverOption[]; errors }>`; `type StopoverOption = { hub: string; leg1: FareOption; leg2: FareOption; nights: number; total: number }`; `candidateHubs(origin, destination, hubs, maxDetour = 1.35): string[]`.
- candidateHubs: keep hubs ≠ origin/destination with `(d(o,h)+d(h,d))/d(o,d) <= maxDetour`.
- Leg1 departs in [departDate−flex, departDate+flex]; leg2 departs ≥ leg1 date + minNights and ≤ leg1 date + maxNights, and leg2 date ≤ arriveBy + flex (date-level; leg1 arrival assumed same/next day, nights counted from leg1 departure date + 1 if durationMin pushes past midnight is out of scope: use departure dates). Best (cheapest total) option per hub; sort by total; return top 15.
- Validation → InputError: origin==destination, arriveBy < departDate, minNights > maxNights, flexDays > 7.
- [ ] Tests: BNE→LHR includes SIN and DXB, excludes AKL/LAX; pairs respect nights bounds; cheapest per hub; validation cases throw.
- [ ] Implement, run, commit.

### Task 6: SerpApi live check
**Files:** `src/lib/providers/serpapi.ts`, fixture, test.
**Produces:** `liveCheck(p: { origins: string[]; destination: string; departDate: string; returnDate?: string }, apiKey, fetchFn=fetch): Promise<FareOption[]>`; `searchesLeft(apiKey, fetchFn=fetch): Promise<number>` (via `https://serpapi.com/account.json`).
- Request `engine=google_flights`, `departure_id` comma-joined origins, `arrival_id`, `outbound_date`, `return_date`, `type` 1/2, `currency=AUD`, `gl=au`, `hl=en`. Map `best_flights`+`other_flights`: first segment departure, `price`, airline of first segment, `stops = flights.length-1`, `durationMin = total_duration`, `source='live'`, bookingUrl = Google Flights search URL for the route/date.
- [ ] Tests: fixture maps; type=2 when no returnDate; `searchesLeft` reads `plan_searches_left`.
- [ ] Implement, run, commit.

### Task 7: API routes + passcode gate
**Files:** `src/lib/server/env.ts` (`getProvider()`, throws `ConfigError` when token missing), `src/lib/server/respond.ts` (maps InputError→400, ConfigError→503, other→502 JSON `{error}`), `src/lib/server/cache.ts` (TTL Map, 30 min), routes `src/app/api/{search,explore,stopover,live,airports}/route.ts`, `src/proxy.ts`, `src/app/login/page.tsx` + server action, `src/lib/auth.ts` (`authToken(passcode): Promise<string>` SHA-256 hex via Web Crypto), test `auth.test.ts`, `respond.test.ts`.
- Live route: GET returns `{searchesLeft}`; POST runs liveCheck only if searchesLeft > 0, else 429.
- Proxy: if `APP_PASSCODE` set and cookie `fs_auth` ≠ authToken, redirect pages to `/login`, return 401 for `/api/*`.
- [ ] Tests: respond mapping; authToken stable & differs per passcode.
- [ ] Implement, `npm run build` passes, commit.

### Task 8: UI pages
**Files:** `src/app/layout.tsx` (nav: Search, Explore, Stopover), `src/app/page.tsx` (search), `src/app/explore/page.tsx`, `src/app/stopover/page.tsx`, `src/components/{AirportInput,FareCard,LiveCheckButton}.tsx`, `src/app/globals.css`.
- AirportInput: chip input with autocomplete from `/api/airports?q=`.
- Search form: From (multi), To (multi), depart, return (optional), ±days (0–3), direct only; results list of FareCard with filter by stops/airline and sort price/duration.
- Explore: From (multi), 30/60/90 toggle, direct only; table of destination city, cheapest price, date, airline → link to Search prefilled.
- Stopover: From, To, depart, arrive by, ±days, min/max nights; list of StopoverOption with both legs, total, separate-tickets warning.
- FareCard shows "found recently" / "live" badge; LiveCheckButton shows searches left and disables at 0.
- [ ] Verify: `npm run build`; run dev with fake provider (`FAKE_DATA=1` uses fixtures) and screenshot each page.
- [ ] Commit.

### Task 9: README and deploy notes
- README: env vars, getting keys, Vercel deploy steps, `FAKE_DATA=1` for offline dev.
- [ ] Commit, push, open PR when repo exists.
