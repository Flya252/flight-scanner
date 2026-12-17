export const AUTH_COOKIE = 'fs_auth';

/** SHA-256 hex of the passcode with an app-specific prefix. Works in Node and Workers. */
export async function authToken(passcode: string): Promise<string> {
  const data = new TextEncoder().encode(`flight-scanner:${passcode}`);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function isAuthorised(passcode: string | undefined, cookie: string | undefined): Promise<boolean> {
  if (!passcode) return true;
  if (!cookie) return false;
  return cookie === (await authToken(passcode));
}
