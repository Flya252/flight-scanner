import { InputError } from '../types';
import { ProviderError } from '../providers/errors';

/** A required server setting (API key etc.) is missing: maps to HTTP 503. */
export class ConfigError extends Error {
  name = 'ConfigError';
}

export function errorResponse(err: unknown): Response {
  if (err instanceof InputError) return Response.json({ error: err.message }, { status: 400 });
  if (err instanceof ConfigError) return Response.json({ error: err.message }, { status: 503 });
  if (err instanceof ProviderError) return Response.json({ error: err.message }, { status: 502 });
  console.error(err);
  return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
}
