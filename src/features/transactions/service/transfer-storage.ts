import { createDemoTransfers } from '@shared/api';
import { roundCurrency } from '@features/accounts/validation';
import type { AccountTransfer } from '../types';

const TRANSFERS_STORAGE_KEY = 'simplimei:transfers:v1';

let memoryTransfers: AccountTransfer[] = createDemoTransfers();

function hasWebStorage(): boolean {
  return (
    typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
  );
}

function normalizeLocalTransfer(raw: unknown): AccountTransfer | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;

  if (
    typeof item.id !== 'string' ||
    typeof item.sourceAccountId !== 'string' ||
    typeof item.destinationAccountId !== 'string' ||
    (item.sourceContext !== 'COMPANY' && item.sourceContext !== 'PERSONAL') ||
    (item.destinationContext !== 'COMPANY' &&
      item.destinationContext !== 'PERSONAL') ||
    (item.direction !== 'COMPANY_TO_PERSONAL' &&
      item.direction !== 'PERSONAL_TO_COMPANY') ||
    typeof item.amount !== 'number' ||
    !Number.isFinite(item.amount) ||
    typeof item.date !== 'string'
  ) {
    return null;
  }

  return {
    id: item.id,
    sourceAccountId: item.sourceAccountId,
    destinationAccountId: item.destinationAccountId,
    sourceContext: item.sourceContext,
    destinationContext: item.destinationContext,
    direction: item.direction,
    amount: roundCurrency(item.amount),
    date: item.date,
    description:
      typeof item.description === 'string' && item.description.trim().length > 0
        ? item.description.trim()
        : null,
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : undefined,
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : undefined,
  };
}

/**
 * Lê as transferências persistidas localmente (Web `localStorage` ou memória).
 */
export function readLocalTransfers(): AccountTransfer[] {
  if (!hasWebStorage()) {
    return memoryTransfers.map((item) => ({ ...item }));
  }

  try {
    const raw = window.localStorage.getItem(TRANSFERS_STORAGE_KEY);
    if (!raw) {
      const seeded = createDemoTransfers();
      memoryTransfers = seeded;
      window.localStorage.setItem(TRANSFERS_STORAGE_KEY, JSON.stringify(seeded));
      return seeded.map((item) => ({ ...item }));
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const normalized = parsed
      .map(normalizeLocalTransfer)
      .filter((item): item is AccountTransfer => item !== null);
    memoryTransfers = normalized;
    return normalized.map((item) => ({ ...item }));
  } catch {
    return memoryTransfers.map((item) => ({ ...item }));
  }
}

/**
 * Persiste a lista de transferências localmente e em memória.
 */
export function writeLocalTransfers(
  transfers: AccountTransfer[]
): AccountTransfer[] {
  const copy = transfers.map((item) => ({ ...item }));
  memoryTransfers = copy;

  if (hasWebStorage()) {
    try {
      window.localStorage.setItem(TRANSFERS_STORAGE_KEY, JSON.stringify(copy));
    } catch {
      // Mantém em memória caso o storage esteja indisponível.
    }
  }

  return copy;
}

/**
 * Limpa o cache local de retiradas e transferências (usado no logout).
 */
export function clearLocalTransfersCache(): void {
  memoryTransfers = createDemoTransfers();

  if (!hasWebStorage()) return;

  try {
    window.localStorage.removeItem(TRANSFERS_STORAGE_KEY);
  } catch {
    // Ignora erro de storage.
  }
}
