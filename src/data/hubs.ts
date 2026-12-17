/**
 * Airports that make good stopovers, in priority order (big, cheap, well-connected hubs first).
 * Each trip uses the first few that are roughly on the way.
 */
export const HUBS = [
  'SIN', 'DXB', 'DOH', 'BKK', 'KUL', 'HKG', 'HND', 'NRT', 'ICN', 'TPE', 'DPS', 'AUH',
  'IST', 'DEL', 'MNL', 'CGK', 'SGN', 'HAN', 'HKT', 'KIX', 'PVG', 'PEK', 'CAN', 'BOM',
  'CMB', 'MLE', 'NAN', 'AKL', 'HNL', 'LAX', 'SFO', 'YVR', 'JNB', 'PER', 'DRW', 'CNS',
  'LHR', 'CDG', 'AMS', 'FRA', 'MUC', 'ZRH', 'VIE', 'FCO', 'BCN', 'MAD', 'LIS', 'ATH',
  'BUD', 'PRG', 'WAW', 'CPH', 'DUB', 'BER', 'MXP', 'OSL', 'ARN', 'HEL', 'BEG', 'SOF',
  'JFK', 'ORD', 'MIA', 'YYZ', 'MEX', 'BOG', 'GRU', 'LIM', 'CAI', 'NBO', 'ADD', 'MCT',
] as const;
