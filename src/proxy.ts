import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE, isAuthorised } from '@/lib/auth';

export async function proxy(req: NextRequest) {
  const ok = await isAuthorised(process.env.APP_PASSCODE, req.cookies.get(AUTH_COOKIE)?.value);
  if (ok) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith('/api/'))
    return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
  const url = new URL('/login', req.url);
  url.searchParams.set('next', req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!login|_next/static|_next/image|favicon.ico).*)'],
};
