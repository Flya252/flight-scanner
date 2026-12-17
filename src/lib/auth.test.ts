import { describe, it, expect } from 'vitest';
import { authToken, isAuthorised } from './auth';

describe('auth', () => {
  it('is stable and differs per passcode', async () => {
    expect(await authToken('abc')).toBe(await authToken('abc'));
    expect(await authToken('abc')).not.toBe(await authToken('abd'));
    expect(await authToken('abc')).toMatch(/^[0-9a-f]{64}$/);
  });
  it('allows everything when no passcode is set', async () => {
    expect(await isAuthorised(undefined, undefined)).toBe(true);
  });
  it('checks the cookie when a passcode is set', async () => {
    expect(await isAuthorised('pw', undefined)).toBe(false);
    expect(await isAuthorised('pw', 'nope')).toBe(false);
    expect(await isAuthorised('pw', await authToken('pw'))).toBe(true);
  });
});
