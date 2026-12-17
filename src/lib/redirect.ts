/** Only allow same-site relative paths after login; anything odd goes home. */
export function safeNext(next: string): string {
  if (!next.startsWith('/') || next.startsWith('//') || /[\\\x00-\x1f]/.test(next)) return '/';
  try {
    const base = 'http://local.invalid';
    const u = new URL(next, base);
    if (u.origin !== base) return '/';
    return u.pathname + u.search;
  } catch {
    return '/';
  }
}
