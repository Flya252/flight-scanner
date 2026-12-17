// Builds src/data/cities.json and src/data/flightable.json from Travelpayouts' free data files.
// cities.json: [cityCode, cityName, country, [airport codes]] for cities with 2+ airports that have flights.
// flightable.json: airport codes that have scheduled flights (used to hide small airfields in search).
// Run: node scripts/build-cities.mjs (after build-airports.mjs)
import { readFile, writeFile } from 'node:fs/promises';

const get = async (u) => (await fetch(u)).json();
const tpAirports = await get('https://api.travelpayouts.com/data/en/airports.json');
const tpCities = await get('https://api.travelpayouts.com/data/en/cities.json');
const ours = new Map(JSON.parse(await readFile(new URL('../src/data/airports.json', import.meta.url), 'utf8')).map((a) => [a[0], a]));

const flightable = tpAirports.filter((a) => a.iata_type === 'airport' && a.flightable && ours.has(a.code));
const byCity = new Map();
for (const a of flightable) {
  if (!byCity.has(a.city_code)) byCity.set(a.city_code, []);
  byCity.get(a.city_code).push(a.code);
}
const cityName = new Map(tpCities.map((c) => [c.code, c.name_translations?.en || c.name]));
const cities = [];
for (const [code, airports] of byCity) {
  if (airports.length < 2 || !cityName.get(code)) continue;
  cities.push([code, cityName.get(code), ours.get(airports[0])[3], airports.sort()]);
}
cities.sort((a, b) => a[0].localeCompare(b[0]));
await writeFile(new URL('../src/data/cities.json', import.meta.url), JSON.stringify(cities));
await writeFile(new URL('../src/data/flightable.json', import.meta.url), JSON.stringify(flightable.map((a) => a.code).sort()));
console.log(`wrote ${cities.length} cities, ${flightable.length} flightable airports`);
