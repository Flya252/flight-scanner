'use client';
import { useActionState } from 'react';
import { login } from './actions';
import { Logo } from '@/components/Logo';

export function LoginForm({ next }: { next: string }) {
  const [error, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="card stack login-card">
      <Logo />
      <p className="muted" style={{ margin: 0 }}>Enter the passcode to continue.</p>
      <label className="field">
        <span>Passcode</span>
        <input name="passcode" type="password" autoFocus required />
      </label>
      <input type="hidden" name="next" value={next} />
      {error && <p className="error">{error}</p>}
      <button className="primary" disabled={pending}>{pending ? 'Checking…' : 'Enter'}</button>
    </form>
  );
}
