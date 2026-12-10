import { createDemoTransactions } from '@shared/api';
import { roundCurrency } from '@features/accounts/validation';
import type { FinancialTransaction } from '../types';

const TRANSACTIONS_STORAGE_KEY = 'simplimei:transactions:v1';

let memoryTransactions: FinancialTransaction[] = createDemoTransactions();

function hasWebStorage(): boolean {
  return (
    typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
  );
}

function normalizeLocalTransaction(raw: unknown): FinancialTransaction | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;

  if (
    typeof item.id !== 'string' ||
    (item.type !== 'INCOME' && item.type !== 'EXPENSE') ||
    typeof item.amount !== 'number' ||
    !Number.isFinite(item.amount) ||
    typeof item.date !== 'string' ||
    typeof item.description !== 'string' ||
    typeof item.category !== 'string' ||
    (item.categoryType !== 'STANDARD' && item.categoryType !== 'CUSTOM') ||
    (item.context !== 'PERSONAL' && item.context !== 'COMPANY') ||
    typeof item.bankAccountId !== 'string'
  ) {
    return null;
  }

  return {
    id: item.id,
    type: item.type,
    amount: roundCurrency(item.amount),
    date: item.date,
    description: item.description,
    category: item.category,
    categoryType: item.categoryType,
    context: item.context,
    bankAccountId: item.bankAccountId,
    paymentMethod:
      item.type === 'EXPENSE' && typeof item.paymentMethod === 'string'
        ? item.paymentMethod
        : null,
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : undefined,
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : undefined,
  };
}

/**
 * Lê os lançamentos persistidos localmente (Web `localStorage` ou memória).
 */
export function readLocalTransactions(): FinancialTransaction[] {
  if (!hasWebStorage()) {
    return memoryTransactions.map((item) => ({ ...item }));
  }

  try {
    const raw = window.localStorage.getItem(TRANSACTIONS_STORAGE_KEY);
    if (!raw) {
      const seeded = createDemoTransactions();
      memoryTransactions = seeded;
      window.localStorage.setItem(TRANSACTIONS_STORAGE_KEY, JSON.stringify(seeded));
      return seeded.map((item) => ({ ...item }));
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const normalized = parsed
      .map(normalizeLocalTransaction)
      .filter((item): item is FinancialTransaction => item !== null);
    memoryTransactions = normalized;
    return normalized.map((item) => ({ ...item }));
  } catch {
    return memoryTransactions.map((item) => ({ ...item }));
  }
}

/**
 * Persiste a lista de lançamentos localmente e em memória.
 */
export function writeLocalTransactions(
  transactions: FinancialTransaction[]
): FinancialTransaction[] {
  const copy = transactions.map((item) => ({ ...item }));
  memoryTransactions = copy;

  if (hasWebStorage()) {
    try {
      window.localStorage.setItem(TRANSACTIONS_STORAGE_KEY, JSON.stringify(copy));
    } catch {
      // Mantém em memória caso o storage esteja indisponível.
    }
  }

  return copy;
}

/**
 * Limpa o cache local de receitas e despesas (usado no logout).
 */
export function clearLocalTransactionsCache(): void {
  memoryTransactions = createDemoTransactions();

  if (!hasWebStorage()) return;

  try {
    window.localStorage.removeItem(TRANSACTIONS_STORAGE_KEY);
  } catch {
    // Ignora erro de storage.
  }
}
