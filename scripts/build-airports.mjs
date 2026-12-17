// Builds src/data/airports.json from the OpenFlights airports database.
// Run: node scripts/build-airports.mjs
import { writeFile } from 'node:fs/promises';

const SRC = 'https://raw.githubusercontent.com/jpatokal/openflights/master/data/airports.dat';

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

const text = await (await fetch(SRC)).text();
const rows = [];
const seen = new Set();
for (const line of text.split('\n')) {
  if (!line.trim()) continue;
  const f = parseCsvLine(line);
  const iata = f[4];
  if (!/^[A-Z]{3}$/.test(iata) || seen.has(iata)) continue;
  if (f[12] && f[12] !== 'airport') continue;
  seen.add(iata);
  rows.push([iata, f[1], f[2], f[3], Math.round(+f[6] * 1000) / 1000, Math.round(+f[7] * 1000) / 1000]);
}
rows.sort((a, b) => a[0].localeCompare(b[0]));
await writeFile(new URL('../src/data/airports.json', import.meta.url), JSON.stringify(rows));
console.log(`wrote ${rows.length} airports`);
