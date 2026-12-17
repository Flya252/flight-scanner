/** Common airlines for AU travellers; anything else shows its code. */
const NAMES: Record<string, string> = {
  QF: 'Qantas', VA: 'Virgin Australia', JQ: 'Jetstar', ZL: 'Rex', NZ: 'Air New Zealand', SQ: 'Singapore Airlines',
  TR: 'Scoot', EK: 'Emirates', QR: 'Qatar Airways', EY: 'Etihad', CX: 'Cathay Pacific', TG: 'Thai Airways',
  MH: 'Malaysia Airlines', D7: 'AirAsia X', AK: 'AirAsia', GA: 'Garuda Indonesia', PR: 'Philippine Airlines',
  NH: 'ANA', JL: 'Japan Airlines', KE: 'Korean Air', OZ: 'Asiana', CI: 'China Airlines', BR: 'EVA Air',
  CZ: 'China Southern', MU: 'China Eastern', CA: 'Air China', FJ: 'Fiji Airways', UA: 'United', DL: 'Delta',
  AA: 'American', AC: 'Air Canada', BA: 'British Airways', TK: 'Turkish Airlines', AI: 'Air India', VN: 'Vietnam Airlines',
  '5J': 'Cebu Pacific', '3K': 'Jetstar Asia', HA: 'Hawaiian', LA: 'LATAM', SA: 'South African',
};
export const airlineName = (code: string) => NAMES[code] ?? code;
