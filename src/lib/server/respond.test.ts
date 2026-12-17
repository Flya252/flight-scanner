import { describe, it, expect } from 'vitest';
import { errorResponse, ConfigError } from './respond';
import { InputError } from '../types';
import { ProviderError } from '../providers/errors';

describe('errorResponse', () => {
  it.each([
    [new InputError('bad'), 400],
    [new ConfigError('no key'), 503],
    [new ProviderError('upstream'), 502],
    [new Error('oops'), 500],
  ])('maps %s to %i', async (err, status) => {
    const r = errorResponse(err);
    expect(r.status).toBe(status);
    const body = await r.json();
    expect(typeof body.error).toBe('string');
  });
  it('does not leak internal messages for unknown errors', async () => {
    const body = await errorResponse(new Error('secret stack detail')).json();
    expect(body.error).not.toContain('secret');
  });
});
