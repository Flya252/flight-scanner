'use client';
import { useActionState } from 'react';
import { login } from './actions';

export function LoginForm({ next }: { next: string }) {
  const [error, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="card stack" style={{ maxWidth: 360, margin: '4rem auto' }}>
      <h1>Flight Scanner</h1>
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
