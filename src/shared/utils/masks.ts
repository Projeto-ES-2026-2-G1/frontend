import { formatCurrency } from './formatters';

const MAX_CURRENCY_DIGITS = 12;

export function maskCurrency(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, MAX_CURRENCY_DIGITS);
  const value = Number(digits) / 100;
  return value > 0 ? formatCurrency(value) : '';
}

export function parseCurrency(masked: string): number {
  const digits = masked.replace(/\D/g, '').slice(0, MAX_CURRENCY_DIGITS);
  return Number(digits || '0') / 100;
}

export function maskDate(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

export function isValidDate(masked: string): boolean {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(masked);
  if (!m) return false;
  const [, dd, mm, yyyy] = m;
  if (Number(yyyy) < 1900) return false;
  const date = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
  return date.getDate() === Number(dd) && date.getMonth() === Number(mm) - 1;
}

export function formatDate(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${date.getFullYear()}`;
}

export function toIsoDate(masked: string): string {
  const [dd, mm, yyyy] = masked.split('/');
  return `${yyyy}-${mm}-${dd}`;
}