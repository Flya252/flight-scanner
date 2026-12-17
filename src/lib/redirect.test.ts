import { describe, it, expect } from 'vitest';
import { safeNext } from './redirect';

describe('safeNext', () => {
  it('keeps local paths', () => {
    expect(safeNext('/explore?from=BNE')).toBe('/explore?from=BNE');
  });
  it.each(['//evil.com', '/\\evil.com', '/\t/evil.com', 'https://evil.com', '', 'javascript:alert(1)'])(
    'rejects %s',
    (n) => {
      expect(safeNext(n)).toBe('/');
    },
  );
});
