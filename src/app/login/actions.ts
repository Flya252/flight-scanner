'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AUTH_COOKIE, authToken } from '@/lib/auth';

export async function login(_prev: string | undefined, form: FormData): Promise<string | undefined> {
  const passcode = process.env.APP_PASSCODE;
  const entered = String(form.get('passcode') ?? '');
  const next = String(form.get('next') ?? '/');
  if (passcode && entered !== passcode) return 'Wrong passcode.';
  if (passcode) {
    (await cookies()).set(AUTH_COOKIE, await authToken(passcode), {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 180,
    });
  }
  redirect(next.startsWith('/') && !next.startsWith('//') ? next : '/');
}
