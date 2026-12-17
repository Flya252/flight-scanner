/** An upstream flight-data provider failed: maps to HTTP 502. */
export class ProviderError extends Error {
  name = 'ProviderError';
}
