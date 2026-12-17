import { InputError } from '../types';

export function str(sp: URLSearchParams, name: string, required = true): string | undefined {
  const v = sp.get(name)?.trim();
  if (!v) {
    if (required) throw new InputError(`Missing "${name}".`);
    return undefined;
  }
  return v;
}

export function int(sp: URLSearchParams, name: string, fallback: number): number {
  const v = sp.get(name);
  if (v === null || v === '') return fallback;
  const n = Number(v);
  if (!Number.isInteger(n)) throw new InputError(`"${name}" must be a whole number.`);
  return n;
}

export function bool(sp: URLSearchParams, name: string): boolean {
  const v = sp.get(name);
  return v === '1' || v === 'true';
}
