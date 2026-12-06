import { isAxiosError } from 'axios';
import { apiClient } from '@shared/api';
import {
  buildAuthApiUrl,
  buildAuthHeaders,
  getAuthApiBaseUrl,
  getAuthToken,
  getAuthUserId,
} from '@features/auth/service/auth-session';
import type { AccountContext, BankAccount, BankAccountPayload } from '../types';
import { accountHasLinkedTransactions, roundCurrency } from '../validation';

const ACCOUNTS_STORAGE_KEY = 'simplimei:accounts:v1';
const DEFAULT_FINANCIAL_INSTITUTION = 'Carteira padrão';

const DEFAULT_ACCOUNTS: BankAccount[] = [
  {
    id: 'account-company-default',
    name: 'Conta empresarial principal',
    financialInstitution: null,
    agency: null,
    accountNumber: null,
    initialBalance: 0,
    currentBalance: 0,
    context: 'COMPANY',
    companyId: null,
    transactionsCount: 0,
    hasTransactions: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'account-personal-default',
    name: 'Conta pessoal principal',
    financialInstitution: null,
    agency: null,
    accountNumber: null,
    initialBalance: 0,
    currentBalance: 0,
    context: 'PERSONAL',
    companyId: null,
    transactionsCount: 0,
    hasTransactions: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

let memoryAccounts: BankAccount[] = DEFAULT_ACCOUNTS.map((account) => ({ ...account }));
const inFlightDefaultAccounts = new Map<
  string,
  Promise<{ personal: BankAccount; company: BankAccount; accounts: BankAccount[] }>
>();

/**
 * Erro de domínio lançado ao tentar excluir uma conta que possui lançamentos vinculados.
 */
export class AccountHasTransactionsError extends Error {
  readonly code = 'ACCOUNT_HAS_TRANSACTIONS';
  readonly transactionsCount: number;

  constructor(transactionsCount = 0, customMessage?: string) {
    const countLabel =
      transactionsCount > 0
        ? ` (${transactionsCount} ${transactionsCount === 1 ? 'lançamento vinculado' : 'lançamentos vinculados'})`
        : '';

    super(
      customMessage ??
        `Esta conta possui transações vinculadas${countLabel} e não pode ser excluída. Remova ou mova os lançamentos antes de tentar novamente.`
    );
    this.name = 'AccountHasTransactionsError';
    this.transactionsCount = transactionsCount;
  }
}

export function isAccountHasTransactionsError(
  error: unknown
): error is AccountHasTransactionsError {
  return error instanceof AccountHasTransactionsError;
}

function getApiUserId(explicitUserId?: string): string | null {
  const candidate =
    explicitUserId?.trim() ||
    getAuthUserId() ||
    process.env.EXPO_PUBLIC_USER_ID?.trim() ||
    '';
  return candidate.length > 0 ? candidate : null;
}

async function resolveAuthenticatedApiCall(
  method: string,
  suffix = '',
  explicitUserId?: string
): Promise<{ url: string; headers: Record<string, string> } | null> {
  const baseUrl = getAuthApiBaseUrl();
  if (!baseUrl) {
    return null;
  }

  const userId = getApiUserId(explicitUserId);
  const token = getAuthToken();
  if (!userId || !token) {
    throw new Error('Sessão expirada ou não autenticada. Faça login novamente.');
  }

  const url = buildAuthApiUrl(
    baseUrl,
    `/api/users/${userId}/bank-accounts${suffix}`
  );
  const headers = await buildAuthHeaders(method, url, token);
  return { url, headers };
}

/**
 * Limpa o cache local de contas financeiras (usado no logout).
 */
export function clearLocalAccountsCache(): void {
  memoryAccounts = DEFAULT_ACCOUNTS.map((account) => ({ ...account }));

  if (!hasWebStorage()) return;

  try {
    window.localStorage.removeItem(ACCOUNTS_STORAGE_KEY);
  } catch {
    // Ignora erro de storage.
  }
}

function hasWebStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function normalizeOptionalString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return roundCurrency(value);
  }
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return roundCurrency(parsed);
    }
  }
  return fallback;
}

function normalizeContext(value: unknown): AccountContext {
  if (typeof value === 'string') {
    const upper = value.trim().toUpperCase();
    if (upper === 'PERSONAL' || upper === 'PESSOAL') {
      return 'PERSONAL';
    }
    if (upper === 'COMPANY' || upper === 'EMPRESA' || upper === 'BUSINESS') {
      return 'COMPANY';
    }
  }
  return 'PERSONAL';
}

/**
 * Normaliza respostas da API (`BankAccountResponse` camelCase, snake_case ou PT-BR)
 * para a entidade `BankAccount` usada no front-end.
 */
function normalizeApiAccount(raw: unknown): BankAccount | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;

  const rawId = record.id ?? record._id;
  const rawName = record.name ?? record.nome;

  if ((typeof rawId !== 'string' && typeof rawId !== 'number') || typeof rawName !== 'string') {
    return null;
  }

  const context = normalizeContext(record.context ?? record.contexto);
  const initialBalance = normalizeNumber(
    record.initialBalance ?? record.initial_balance ?? record.saldoInicial,
    0
  );
  const currentBalance = normalizeNumber(
    record.currentBalance ?? record.current_balance ?? record.saldoAtual,
    initialBalance
  );
  const rawCount = normalizeNumber(
    record.transactionsCount ??
      record.transactions_count ??
      record.transactionCount ??
      record.linkedTransactionsCount ??
      record.lancamentosCount,
    0
  );
  const transactionsCount = Math.max(0, Math.trunc(rawCount));
  const hasTransactions =
    Boolean(
      record.hasTransactions ??
        record.has_transactions ??
        record.hasLinkedTransactions ??
        record.possuiTransacoes
    ) || transactionsCount > 0;

  const rawCompanyId = record.companyId ?? record.company_id ?? record.empresaId;
  const companyId =
    context === 'COMPANY' && (typeof rawCompanyId === 'string' || typeof rawCompanyId === 'number')
      ? String(rawCompanyId).trim() || null
      : null;

  return {
    id: String(rawId),
    name: rawName.trim(),
    financialInstitution: normalizeOptionalString(
      record.financialInstitution ??
        record.financial_institution ??
        record.institution ??
        record.bank ??
        record.instituicaoFinanceira ??
        record.banco
    ),
    agency: normalizeOptionalString(record.agency ?? record.agencia),
    accountNumber: normalizeOptionalString(
      record.accountNumber ?? record.account_number ?? record.numeroConta ?? record.numero_conta
    ),
    initialBalance,
    currentBalance,
    context,
    companyId,
    transactionsCount,
    hasTransactions,
    initialBalanceUpdatedAt:
      normalizeOptionalString(record.initialBalanceUpdatedAt ?? record.initial_balance_updated_at) ??
      undefined,
    createdAt: normalizeOptionalString(record.createdAt ?? record.created_at) ?? undefined,
    updatedAt: normalizeOptionalString(record.updatedAt ?? record.updated_at) ?? undefined,
  };
}

function extractApiList(data: unknown): BankAccount[] {
  const candidates = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>).data)
      ? ((data as Record<string, unknown>).data as unknown[])
      : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>).accounts)
        ? ((data as Record<string, unknown>).accounts as unknown[])
        : data &&
            typeof data === 'object' &&
            Array.isArray((data as Record<string, unknown>).bankAccounts)
          ? ((data as Record<string, unknown>).bankAccounts as unknown[])
          : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>).contas)
            ? ((data as Record<string, unknown>).contas as unknown[])
            : [];

  return candidates
    .map(normalizeApiAccount)
    .filter((item): item is BankAccount => item !== null);
}

function readLocalAccounts(): BankAccount[] {
  if (!hasWebStorage()) {
    return memoryAccounts.map((account) => ({ ...account }));
  }

  try {
    const stored = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!stored) {
      window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(DEFAULT_ACCOUNTS));
      return DEFAULT_ACCOUNTS.map((account) => ({ ...account }));
    }

    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) {
      return DEFAULT_ACCOUNTS.map((account) => ({ ...account }));
    }

    return parsed
      .map(normalizeApiAccount)
      .filter((item): item is BankAccount => item !== null);
  } catch {
    return memoryAccounts.map((account) => ({ ...account }));
  }
}

function writeLocalAccounts(accounts: BankAccount[]): BankAccount[] {
  const copy = accounts.map((account) => ({ ...account }));
  memoryAccounts = copy;

  if (hasWebStorage()) {
    try {
      window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(copy));
    } catch {
      // Ignora erro de quota/privacidade mantendo estado em memória.
    }
  }

  return copy;
}

function generateLocalAccountId(): string {
  return `account-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isLinkedTransactionsApiError(status: number | undefined, message: string | null): boolean {
  if (status === 409) return true;
  if (!message) return false;
  const lowered = message.toLowerCase();
  return (
    lowered.includes('transa') ||
    lowered.includes('lançament') ||
    lowered.includes('lancament') ||
    lowered.includes('vinculad') ||
    lowered.includes('linked') ||
    lowered.includes('constraint')
  );
}

function extractAxiosApiMessage(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const record = data as Record<string, unknown>;
  const apiMessage = record.message ?? record.error ?? record.detail;
  if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
    return apiMessage.trim();
  }
  if (Array.isArray(apiMessage) && apiMessage.length > 0 && typeof apiMessage[0] === 'string') {
    return apiMessage[0].trim();
  }
  return null;
}

/**
 * Converte erros de rede, domínio ou API em mensagens claras para o usuário.
 */
export function getAccountErrorMessage(error: unknown): string {
  if (isAccountHasTransactionsError(error)) {
    return error.message;
  }

  if (isAxiosError(error)) {
    const apiMessage = extractAxiosApiMessage(error.response?.data);
    if (isLinkedTransactionsApiError(error.response?.status, apiMessage)) {
      return (
        apiMessage ??
        'Esta conta possui transações vinculadas e não pode ser excluída. Remova ou mova os lançamentos antes de tentar novamente.'
      );
    }

    if (apiMessage) {
      return apiMessage;
    }

    if (!error.response) {
      return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
    }

    return 'Não foi possível concluir a operação com a conta financeira. Tente novamente.';
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return 'Ocorreu um erro inesperado ao gerenciar as contas financeiras.';
}

function buildApiRequestBody(payload: BankAccountPayload) {
  return {
    name: payload.name.trim(),
    financialInstitution:
      payload.financialInstitution?.trim() || DEFAULT_FINANCIAL_INSTITUTION,
    initialBalance: roundCurrency(payload.initialBalance),
    context: payload.context,
    companyId: payload.context === 'COMPANY' ? payload.companyId ?? null : null,
    agency: payload.agency?.trim() || null,
    accountNumber: payload.accountNumber?.trim() || null,
  };
}

/**
 * Lista todas as contas financeiras do usuário.
 * Integra com `BankAccountController` (`/api/users/{userId}/bank-accounts`) quando
 * `EXPO_PUBLIC_API_URL` está configurada e usa persistência local no modo offline/web.
 */
export async function listAccounts(userId?: string): Promise<BankAccount[]> {
  const api = await resolveAuthenticatedApiCall('GET', '', userId);
  if (api) {
    const response = await apiClient.get<unknown>(api.url, { headers: api.headers });
    return extractApiList(response.data);
  }

  return readLocalAccounts();
}

/**
 * Garante a existência das contas padrão (`PERSONAL` e `COMPANY`) para compatibilidade
 * com a camada compartilhada (#19) consumida por #50 e #56.
 */
export async function ensureDefaultAccounts(
  userId?: string,
  defaultCompanyId: string | null = null
): Promise<{ personal: BankAccount; company: BankAccount; accounts: BankAccount[] }> {
  const flightKey = userId?.trim() || getAuthUserId() || '__local__';
  const existingPromise = inFlightDefaultAccounts.get(flightKey);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async () => {
    const existing = await listAccounts(userId);
    let personal = existing.find((account) => account.context === 'PERSONAL');
    let company = existing.find((account) => account.context === 'COMPANY');

    if (!personal) {
      personal = await createAccount(
        {
          name: 'Conta pessoal principal',
          initialBalance: 0,
          context: 'PERSONAL',
          financialInstitution: DEFAULT_FINANCIAL_INSTITUTION,
          agency: null,
          accountNumber: null,
        },
        userId
      );
    }

    if (!company) {
      company = await createAccount(
        {
          name: 'Conta empresarial principal',
          initialBalance: 0,
          context: 'COMPANY',
          companyId: defaultCompanyId,
          financialInstitution: DEFAULT_FINANCIAL_INSTITUTION,
          agency: null,
          accountNumber: null,
        },
        userId
      );
    }

    const accounts = await listAccounts(userId);
    return { personal, company, accounts };
  })().finally(() => {
    inFlightDefaultAccounts.delete(flightKey);
  });

  inFlightDefaultAccounts.set(flightKey, task);
  return task;
}

/**
 * Cadastra uma nova conta financeira.
 */
export async function createAccount(
  payload: BankAccountPayload,
  userId?: string
): Promise<BankAccount> {
  const api = await resolveAuthenticatedApiCall('POST', '', userId);
  if (api) {
    const response = await apiClient.post<unknown>(
      api.url,
      buildApiRequestBody(payload),
      { headers: api.headers }
    );
    const created = normalizeApiAccount(response.data);
    if (!created) {
      throw new Error('Resposta inválida ao cadastrar a conta financeira.');
    }
    return created;
  }

  const current = readLocalAccounts();
  const now = new Date().toISOString();
  const initialBalance = roundCurrency(payload.initialBalance);

  const created: BankAccount = {
    id: generateLocalAccountId(),
    name: payload.name.trim(),
    financialInstitution: payload.financialInstitution?.trim() || null,
    agency: payload.agency?.trim() || null,
    accountNumber: payload.accountNumber?.trim() || null,
    initialBalance,
    currentBalance: initialBalance,
    context: payload.context,
    companyId: payload.context === 'COMPANY' ? payload.companyId ?? null : null,
    transactionsCount: 0,
    hasTransactions: false,
    initialBalanceUpdatedAt: now,
    createdAt: now,
    updatedAt: now,
  };

  writeLocalAccounts([...current, created]);
  return created;
}

/**
 * Atualiza uma conta financeira existente.
 * Mantém a regra de negócio do back-end (`BankAccountServiceImpl`): ao alterar o
 * saldo inicial, aplica a diferença proporcionalmente ao saldo atual.
 */
export async function updateAccount(
  id: string,
  payload: BankAccountPayload,
  userId?: string
): Promise<BankAccount> {
  const api = await resolveAuthenticatedApiCall('PUT', `/${id}`, userId);
  if (api) {
    const response = await apiClient.put<unknown>(
      api.url,
      buildApiRequestBody(payload),
      { headers: api.headers }
    );
    const updated = normalizeApiAccount(response.data);
    if (!updated) {
      throw new Error('Resposta inválida ao atualizar a conta financeira.');
    }
    return updated;
  }

  const current = readLocalAccounts();
  const existing = current.find((account) => account.id === id);
  if (!existing) {
    throw new Error('Conta financeira não encontrada.');
  }

  const now = new Date().toISOString();
  const nextInitialBalance = roundCurrency(payload.initialBalance);
  const balanceChanged = nextInitialBalance !== existing.initialBalance;
  const nextCurrentBalance = balanceChanged
    ? roundCurrency(existing.currentBalance + (nextInitialBalance - existing.initialBalance))
    : existing.currentBalance;

  const updatedAccount: BankAccount = {
    ...existing,
    name: payload.name.trim(),
    financialInstitution: payload.financialInstitution?.trim() || null,
    agency: payload.agency?.trim() || null,
    accountNumber: payload.accountNumber?.trim() || null,
    initialBalance: nextInitialBalance,
    currentBalance: nextCurrentBalance,
    context: payload.context,
    companyId: payload.context === 'COMPANY' ? payload.companyId ?? null : null,
    initialBalanceUpdatedAt: balanceChanged ? now : existing.initialBalanceUpdatedAt,
    updatedAt: now,
  };

  const nextList = current.map((account) => (account.id === id ? updatedAccount : account));
  writeLocalAccounts(nextList);
  return updatedAccount;
}

/**
 * Exclui uma conta financeira.
 * Bloqueia a exclusão com `AccountHasTransactionsError` caso existam lançamentos vinculados.
 */
export async function deleteAccount(id: string, userId?: string): Promise<void> {
  const api = await resolveAuthenticatedApiCall('DELETE', `/${id}`, userId);
  if (api) {
    try {
      await apiClient.delete(api.url, { headers: api.headers });
      return;
    } catch (error) {
      if (isAxiosError(error)) {
        const apiMessage = extractAxiosApiMessage(error.response?.data);
        if (isLinkedTransactionsApiError(error.response?.status, apiMessage)) {
          throw new AccountHasTransactionsError(0, apiMessage ?? undefined);
        }
      }
      throw error;
    }
  }

  const current = readLocalAccounts();
  const existing = current.find((account) => account.id === id);
  if (!existing) {
    throw new Error('Conta financeira não encontrada.');
  }

  if (accountHasLinkedTransactions(existing)) {
    throw new AccountHasTransactionsError(existing.transactionsCount);
  }

  writeLocalAccounts(current.filter((account) => account.id !== id));
}

/**
 * Ajusta o saldo atual e a contagem de lançamentos de uma conta no armazenamento local/mock
 * após criação, atualização ou exclusão de receitas, despesas ou transferências.
 */
export function applyLocalAccountBalanceDelta(
  accountId: string,
  balanceDelta: number,
  transactionsCountDelta = 0
): BankAccount | null {
  const current = readLocalAccounts();
  let updatedAccount: BankAccount | null = null;

  const next = current.map((account) => {
    if (account.id !== accountId) {
      return account;
    }

    const nextCount = Math.max(0, account.transactionsCount + transactionsCountDelta);
    updatedAccount = {
      ...account,
      currentBalance: roundCurrency(account.currentBalance + balanceDelta),
      transactionsCount: nextCount,
      hasTransactions: nextCount > 0,
      updatedAt: new Date().toISOString(),
    };
    return updatedAccount;
  });

  if (!updatedAccount) {
    return null;
  }

  writeLocalAccounts(next);
  return updatedAccount;
}
