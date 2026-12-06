import { isAxiosError } from 'axios';
import {
  apiExpenseDtoSchema,
  apiExpenseListSchema,
  apiIncomeDtoSchema,
  apiIncomeListSchema,
  deleteValidated,
  getValidated,
  isMockApiMode,
  parseApiNumeric,
  postValidated,
  putValidated,
  ValidationError,
} from '@shared/api';
import type {
  ApiExpenseDto,
  ApiExpenseRequest,
  ApiIncomeDto,
  ApiIncomeRequest,
} from '@shared/types';
import {
  applyLocalAccountBalanceDelta,
  ensureDefaultAccounts,
} from '@features/accounts/service';
import { roundCurrency } from '@features/accounts/validation';
import { getAuthToken, getAuthUserId } from '@features/auth/service/auth-session';
import type { FinancialTransaction, TransactionPayload } from '../types';
import {
  readLocalTransactions,
  writeLocalTransactions,
} from './transaction-storage';

function resolveApiUserId(explicitUserId?: string): string {
  const userId =
    explicitUserId?.trim() ||
    getAuthUserId() ||
    process.env.EXPO_PUBLIC_USER_ID?.trim() ||
    '';
  const token = getAuthToken();

  if (!userId || !token) {
    throw new Error('Sessão expirada ou não autenticada. Faça login novamente.');
  }

  return userId;
}

function generateLocalTransactionId(type: FinancialTransaction['type']): string {
  const prefix = type === 'INCOME' ? 'income' : 'expense';
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function sortTransactionsRecentFirst(
  list: FinancialTransaction[]
): FinancialTransaction[] {
  return [...list].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;

    const aStamp = a.updatedAt ?? a.createdAt ?? '';
    const bStamp = b.updatedAt ?? b.createdAt ?? '';
    const byStamp = bStamp.localeCompare(aStamp);
    if (byStamp !== 0) return byStamp;

    return a.description.localeCompare(b.description, 'pt-BR', {
      sensitivity: 'base',
    });
  });
}

function mapIncomeDtoToTransaction(dto: ApiIncomeDto): FinancialTransaction {
  return {
    id: dto.id,
    type: 'INCOME',
    amount: parseApiNumeric(dto.amount),
    date: dto.date,
    description: dto.description,
    category: dto.category,
    categoryType: dto.categoryType,
    context: dto.context,
    bankAccountId: dto.bankAccountId,
    paymentMethod: null,
  };
}

function mapExpenseDtoToTransaction(dto: ApiExpenseDto): FinancialTransaction {
  return {
    id: dto.id,
    type: 'EXPENSE',
    amount: parseApiNumeric(dto.amount),
    date: dto.date,
    description: dto.description,
    category: dto.category,
    categoryType: dto.categoryType,
    context: dto.context,
    bankAccountId: dto.bankAccountId,
    paymentMethod: dto.paymentMethod ?? null,
  };
}

function signedBalanceImpact(
  type: FinancialTransaction['type'],
  amount: number
): number {
  const normalized = roundCurrency(amount);
  return type === 'INCOME' ? normalized : -normalized;
}

async function resolveTargetBankAccountId(
  payload: TransactionPayload,
  userId?: string,
  fallbackBankAccountId?: string | null
): Promise<string> {
  const explicit = payload.bankAccountId?.trim() || fallbackBankAccountId?.trim();
  if (explicit) {
    return explicit;
  }

  const defaults = await ensureDefaultAccounts(userId);
  return payload.context === 'COMPANY' ? defaults.company.id : defaults.personal.id;
}

function buildIncomeRequestBody(
  payload: TransactionPayload,
  bankAccountId: string
): ApiIncomeRequest {
  return {
    amount: roundCurrency(payload.amount),
    date: payload.date,
    description: payload.description.trim(),
    category: payload.category.trim(),
    categoryType: payload.categoryType,
    context: payload.context,
    bankAccountId,
  };
}

function buildExpenseRequestBody(
  payload: TransactionPayload,
  bankAccountId: string
): ApiExpenseRequest {
  return {
    amount: roundCurrency(payload.amount),
    date: payload.date,
    description: payload.description.trim(),
    category: payload.category.trim(),
    categoryType: payload.categoryType,
    context: payload.context,
    bankAccountId,
    paymentMethod: payload.paymentMethod?.trim() || null,
  };
}

function extractAxiosMessage(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const record = data as Record<string, unknown>;
  const candidate = record.message ?? record.error ?? record.detail;
  if (typeof candidate === 'string' && candidate.trim().length > 0) {
    return candidate.trim();
  }
  if (Array.isArray(candidate) && typeof candidate[0] === 'string') {
    return candidate[0].trim();
  }
  return null;
}

/**
 * Converte erros HTTP, de validação ou de rede em mensagens amigáveis em português.
 */
export function getTransactionErrorMessage(error: unknown): string {
  if (error instanceof ValidationError) {
    return 'Os dados recebidos do servidor não correspondem ao formato esperado.';
  }

  if (isAxiosError(error)) {
    const apiMessage = extractAxiosMessage(error.response?.data);
    if (apiMessage) {
      if (apiMessage.toLowerCase().includes('category is not available')) {
        return 'A categoria escolhida não está disponível no servidor para este contexto.';
      }
      if (apiMessage.toLowerCase().includes('bank account not found')) {
        return 'A conta financeira selecionada não foi encontrada.';
      }
      return apiMessage;
    }

    if (!error.response) {
      return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
    }

    return 'Não foi possível concluir a operação com o lançamento. Tente novamente.';
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return 'Ocorreu um erro inesperado ao gerenciar os lançamentos.';
}

/**
 * Lista todas as receitas e despesas do usuário ordenadas da mais recente para a mais antiga.
 */
export async function listTransactions(
  userId?: string
): Promise<FinancialTransaction[]> {
  if (!isMockApiMode()) {
    const resolvedUserId = resolveApiUserId(userId);
    const [incomes, expenses] = await Promise.all([
      getValidated(`/api/users/${resolvedUserId}/incomes`, apiIncomeListSchema),
      getValidated(
        `/api/users/${resolvedUserId}/expenses`,
        apiExpenseListSchema
      ),
    ]);

    return sortTransactionsRecentFirst([
      ...incomes.map(mapIncomeDtoToTransaction),
      ...expenses.map(mapExpenseDtoToTransaction),
    ]);
  }

  return sortTransactionsRecentFirst(readLocalTransactions());
}

/**
 * Registra uma nova receita ou despesa vinculando automaticamente a conta padrão quando necessário.
 */
export async function createTransaction(
  payload: TransactionPayload,
  userId?: string
): Promise<FinancialTransaction> {
  const bankAccountId = await resolveTargetBankAccountId(payload, userId);

  if (!isMockApiMode()) {
    const resolvedUserId = resolveApiUserId(userId);

    if (payload.type === 'INCOME') {
      const created = await postValidated(
        `/api/users/${resolvedUserId}/incomes`,
        buildIncomeRequestBody(payload, bankAccountId),
        apiIncomeDtoSchema
      );
      return mapIncomeDtoToTransaction(created);
    }

    const created = await postValidated(
      `/api/users/${resolvedUserId}/expenses`,
      buildExpenseRequestBody(payload, bankAccountId),
      apiExpenseDtoSchema
    );
    return mapExpenseDtoToTransaction(created);
  }

  const now = new Date().toISOString();
  const created: FinancialTransaction = {
    id: generateLocalTransactionId(payload.type),
    type: payload.type,
    amount: roundCurrency(payload.amount),
    date: payload.date,
    description: payload.description.trim(),
    category: payload.category.trim(),
    categoryType: payload.categoryType,
    context: payload.context,
    bankAccountId,
    paymentMethod:
      payload.type === 'EXPENSE' ? payload.paymentMethod?.trim() || null : null,
    createdAt: now,
    updatedAt: now,
  };

  const current = readLocalTransactions();
  writeLocalTransactions([created, ...current]);
  applyLocalAccountBalanceDelta(
    bankAccountId,
    signedBalanceImpact(created.type, created.amount),
    1
  );

  return created;
}

/**
 * Atualiza uma receita ou despesa existente (inclusive quando o usuário alterna entre Receita e Despesa).
 */
export async function updateTransaction(
  existing: FinancialTransaction,
  payload: TransactionPayload,
  userId?: string
): Promise<FinancialTransaction> {
  const bankAccountId = await resolveTargetBankAccountId(
    payload,
    userId,
    existing.context === payload.context ? existing.bankAccountId : undefined
  );

  if (!isMockApiMode()) {
    const resolvedUserId = resolveApiUserId(userId);

    if (existing.type === payload.type) {
      if (payload.type === 'INCOME') {
        const updated = await putValidated(
          `/api/users/${resolvedUserId}/incomes/${existing.id}`,
          buildIncomeRequestBody(payload, bankAccountId),
          apiIncomeDtoSchema
        );
        return mapIncomeDtoToTransaction(updated);
      }

      const updated = await putValidated(
        `/api/users/${resolvedUserId}/expenses/${existing.id}`,
        buildExpenseRequestBody(payload, bankAccountId),
        apiExpenseDtoSchema
      );
      return mapExpenseDtoToTransaction(updated);
    }

    const recreated = await createTransaction(
      { ...payload, bankAccountId },
      resolvedUserId
    );
    const deletePath =
      existing.type === 'INCOME'
        ? `/api/users/${resolvedUserId}/incomes/${existing.id}`
        : `/api/users/${resolvedUserId}/expenses/${existing.id}`;

    try {
      await deleteValidated(deletePath);
    } catch (error) {
      const rollbackPath =
        recreated.type === 'INCOME'
          ? `/api/users/${resolvedUserId}/incomes/${recreated.id}`
          : `/api/users/${resolvedUserId}/expenses/${recreated.id}`;
      await deleteValidated(rollbackPath).catch(() => {});
      throw error;
    }

    return recreated;
  }

  const current = readLocalTransactions();
  const targetIndex = current.findIndex((item) => item.id === existing.id);
  if (targetIndex === -1) {
    throw new Error('Lançamento não encontrado para atualização.');
  }

  const storedExisting = current[targetIndex];
  const now = new Date().toISOString();
  const updated: FinancialTransaction = {
    ...storedExisting,
    id:
      storedExisting.type === payload.type
        ? storedExisting.id
        : generateLocalTransactionId(payload.type),
    type: payload.type,
    amount: roundCurrency(payload.amount),
    date: payload.date,
    description: payload.description.trim(),
    category: payload.category.trim(),
    categoryType: payload.categoryType,
    context: payload.context,
    bankAccountId,
    paymentMethod:
      payload.type === 'EXPENSE' ? payload.paymentMethod?.trim() || null : null,
    updatedAt: now,
  };

  const nextList = current.map((item, idx) => (idx === targetIndex ? updated : item));
  writeLocalTransactions(nextList);

  const oldImpact = signedBalanceImpact(
    storedExisting.type,
    storedExisting.amount
  );
  const newImpact = signedBalanceImpact(updated.type, updated.amount);

  if (storedExisting.bankAccountId === updated.bankAccountId) {
    applyLocalAccountBalanceDelta(
      updated.bankAccountId,
      roundCurrency(newImpact - oldImpact),
      0
    );
  } else {
    applyLocalAccountBalanceDelta(storedExisting.bankAccountId, -oldImpact, -1);
    applyLocalAccountBalanceDelta(updated.bankAccountId, newImpact, 1);
  }

  return updated;
}

/**
 * Exclui uma receita ou despesa e reverte o impacto correspondente no saldo da conta.
 */
export async function deleteTransaction(
  transaction: FinancialTransaction,
  userId?: string
): Promise<void> {
  if (!isMockApiMode()) {
    const resolvedUserId = resolveApiUserId(userId);
    const deletePath =
      transaction.type === 'INCOME'
        ? `/api/users/${resolvedUserId}/incomes/${transaction.id}`
        : `/api/users/${resolvedUserId}/expenses/${transaction.id}`;
    await deleteValidated(deletePath);
    return;
  }

  const current = readLocalTransactions();
  const existing = current.find((item) => item.id === transaction.id);
  if (!existing) {
    throw new Error('Lançamento não encontrado.');
  }

  writeLocalTransactions(current.filter((item) => item.id !== transaction.id));
  applyLocalAccountBalanceDelta(
    existing.bankAccountId,
    -signedBalanceImpact(existing.type, existing.amount),
    -1
  );
}
