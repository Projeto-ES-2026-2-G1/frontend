import { allowMemoryFallback, categoryStorage } from './category-storage';
import { readLocalTransactions, writeLocalTransactions } from '@features/transactions/service/transaction-storage';
import type { FinancialTransaction } from '@features/transactions/types';
import { isAxiosError } from 'axios';
import { apiClient } from '@shared/api';
import {
  buildAuthApiUrl,
  buildAuthHeaders,
  getAuthApiBaseUrl,
  getAuthToken,
  getAuthUserId,
} from '@features/auth/service/auth-session';
import {
  buildDefaultStandardCategories,
  buildStandardCategoryKey,
  resolveDefaultStandardTransactionType,
} from '../constants';
import type {
  Category,
  CategoryContext,
  CategoryOrigin,
  CategoryPayload,
  CategoryTransactionType,
} from '../types';
import {
  categoryHasLinkedTransactions,
  getCategoryContextLabel,
  normalizeCategoryNameForComparison,
  sortCategories,
} from '../validation';

const CATEGORIES_STORAGE_KEY = 'simplimei:categories:v1';
const CATEGORY_TYPES_META_STORAGE_KEY = 'simplimei:category-transaction-types:v1';

let memoryCategories: Category[] = buildDefaultStandardCategories();
let memoryTransactionTypesMeta: Record<string, CategoryTransactionType> = {};

/**
 * Erro de domínio lançado ao tentar excluir uma categoria personalizada
 * que possui transações associadas.
 */
export class CategoryHasTransactionsError extends Error {
  readonly code = 'CATEGORY_HAS_TRANSACTIONS';
  readonly transactionsCount: number;

  constructor(transactionsCount = 0, customMessage?: string) {
    const countLabel =
      transactionsCount > 0
        ? ` (${transactionsCount} ${transactionsCount === 1 ? 'transação vinculada' : 'transações vinculadas'})`
        : '';

    super(
      customMessage ??
        `Esta categoria possui transações vinculadas${countLabel} e não pode ser excluída. Altere a categoria ou remova os lançamentos associados antes de tentar novamente.`
    );
    this.name = 'CategoryHasTransactionsError';
    this.transactionsCount = transactionsCount;
  }
}

/**
 * Erro de domínio lançado ao tentar editar ou excluir uma categoria padrão do sistema.
 */
export class StandardCategoryImmutableError extends Error {
  readonly code = 'STANDARD_CATEGORY_IMMUTABLE';

  constructor(action: 'edit' | 'delete') {
    super(
      action === 'edit'
        ? 'Categorias padrão do sistema são fixas e não podem ser editadas.'
        : 'Categorias padrão do sistema são fixas e não podem ser excluídas. Você pode ocultá-las na seleção de categorias padrão.'
    );
    this.name = 'StandardCategoryImmutableError';
  }
}

export function isCategoryHasTransactionsError(
  error: unknown
): error is CategoryHasTransactionsError {
  return error instanceof CategoryHasTransactionsError;
}

export function isStandardCategoryImmutableError(
  error: unknown
): error is StandardCategoryImmutableError {
  return error instanceof StandardCategoryImmutableError;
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
    `/api/users/${userId}/categories${suffix}`
  );
  const headers = await buildAuthHeaders(method, url, token);
  return { url, headers };
}



function normalizeOptionalString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeContext(value: unknown): CategoryContext {
  if (typeof value === 'string') {
    const upper = value.trim().toUpperCase();
    if (upper === 'PERSONAL' || upper === 'PESSOAL') {
      return 'PERSONAL';
    }
    if (upper === 'COMPANY' || upper === 'EMPRESA' || upper === 'BUSINESS') {
      return 'COMPANY';
    }
  }
  return 'COMPANY';
}

function normalizeOrigin(value: unknown, userId: string | null): CategoryOrigin {
  if (typeof value === 'string') {
    const upper = value.trim().toUpperCase();
    if (upper === 'STANDARD' || upper === 'PADRAO' || upper === 'PADRÃO' || upper === 'DEFAULT') {
      return 'STANDARD';
    }
    if (upper === 'CUSTOM' || upper === 'PERSONALIZADA' || upper === 'USER') {
      return 'CUSTOM';
    }
  }
  return userId ? 'CUSTOM' : 'STANDARD';
}

function normalizeTransactionType(value: unknown): CategoryTransactionType | null {
  if (typeof value !== 'string') return null;
  const upper = value.trim().toUpperCase();
  if (upper === 'INCOME' || upper === 'RECEITA' || upper === 'REVENUE') {
    return 'INCOME';
  }
  if (upper === 'EXPENSE' || upper === 'DESPESA') {
    return 'EXPENSE';
  }
  return null;
}

function readTransactionTypesMeta(): Record<string, CategoryTransactionType> {
  if (!categoryStorage) {
    return { ...memoryTransactionTypesMeta };
  }

  try {
    const raw = categoryStorage.getItem(CATEGORY_TYPES_META_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...memoryTransactionTypesMeta };

    const result: Record<string, CategoryTransactionType> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const normalized = normalizeTransactionType(value);
      if (normalized) {
        result[key] = normalized;
      }
    }
    memoryTransactionTypesMeta = result;
    return result;
  } catch (error) {
    if (!allowMemoryFallback) throw error;
    return { ...memoryTransactionTypesMeta };
  }
}

function writeTransactionTypeMeta(
  categoryId: string,
  transactionType: CategoryTransactionType | null
): void {
  const current = readTransactionTypesMeta();
  if (transactionType === null) {
    delete current[categoryId];
  } else {
    current[categoryId] = transactionType;
  }
  memoryTransactionTypesMeta = current;

  if (!categoryStorage) return;
  try {
    categoryStorage.setItem(CATEGORY_TYPES_META_STORAGE_KEY, JSON.stringify(current));
  } catch (error) {
    if (!allowMemoryFallback) throw error;
    // Ignora erro de storage mantendo metadado em memória.
  }
}

/**
 * Normaliza respostas da API (`CategoryResponse` do back-end: `{ id, name, context, type, userId }`)
 * ou registros locais para a entidade `Category` usada no front-end.
 */
function normalizeApiCategory(
  raw: unknown,
  transactionTypesMeta: Record<string, CategoryTransactionType>
): Category | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;

  const rawId = record.id ?? record._id;
  const rawName = record.name ?? record.nome;

  if ((typeof rawId !== 'string' && typeof rawId !== 'number') || typeof rawName !== 'string') {
    return null;
  }

  const id = String(rawId);
  const name = rawName.trim();
  if (!name) return null;

  const context = normalizeContext(record.context ?? record.contexto);
  const userId = normalizeOptionalString(record.userId ?? record.user_id);
  const origin = normalizeOrigin(record.origin ?? record.type ?? record.origem, userId);

  const explicitTransactionType = normalizeTransactionType(
    record.transactionType ??
      record.transaction_type ??
      record.flowType ??
      record.flow_type ??
      record.kind ??
      record.tipoLancamento ??
      record.tipo_lancamento
  );

  const transactionType =
    explicitTransactionType ??
    transactionTypesMeta[id] ??
    (origin === 'STANDARD' ? resolveDefaultStandardTransactionType(context, name) : 'EXPENSE');

  const rawCount =
    record.transactionsCount ?? record.transactions_count ?? record.lancamentosCount;
  const transactionsCount =
    typeof rawCount === 'number' && Number.isFinite(rawCount) && rawCount > 0
      ? Math.floor(rawCount)
      : 0;
  const hasTransactions =
    Boolean(record.hasTransactions ?? record.has_transactions ?? record.possuiTransacoes) ||
    transactionsCount > 0;

  return {
    id,
    standardKey: origin === 'STANDARD' ? buildStandardCategoryKey(context, name) : undefined,
    name,
    context,
    origin,
    transactionType,
    userId,
    isActive: record.isActive === undefined ? true : Boolean(record.isActive),
    transactionsCount,
    hasTransactions,
    createdAt: normalizeOptionalString(record.createdAt ?? record.created_at) ?? undefined,
    updatedAt: normalizeOptionalString(record.updatedAt ?? record.updated_at) ?? undefined,
  };
}

function extractApiList(
  data: unknown,
  transactionTypesMeta: Record<string, CategoryTransactionType>
): Category[] {
  const candidates = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>).data)
      ? ((data as Record<string, unknown>).data as unknown[])
      : data &&
          typeof data === 'object' &&
          Array.isArray((data as Record<string, unknown>).categories)
        ? ((data as Record<string, unknown>).categories as unknown[])
        : data &&
            typeof data === 'object' &&
            Array.isArray((data as Record<string, unknown>).categorias)
          ? ((data as Record<string, unknown>).categorias as unknown[])
          : [];

  return candidates
    .map((item) => normalizeApiCategory(item, transactionTypesMeta))
    .filter((item): item is Category => item !== null);
}

/**
 * Garante que todas as 18 categorias padrão alinhadas à migration V7 estejam presentes
 * no storage local mesmo que o usuário tenha uma versão antiga salva.
 */
function ensureStandardCategoriesSeeded(categories: Category[]): Category[] {
  const defaults = buildDefaultStandardCategories();
  const byStandardKey = new Set(
    categories
      .filter((item) => item.origin === 'STANDARD')
      .map((item) => item.standardKey ?? buildStandardCategoryKey(item.context, item.name))
  );

  const missingDefaults = defaults.filter(
    (seed) => !byStandardKey.has(seed.standardKey ?? buildStandardCategoryKey(seed.context, seed.name))
  );

  return sortCategories([...categories, ...missingDefaults]);
}

function readLocalCategories(): Category[] {
  const meta = readTransactionTypesMeta();

  if (!categoryStorage) {
    return ensureStandardCategoriesSeeded(memoryCategories.map((item) => ({ ...item })));
  }

  try {
    const stored = categoryStorage.getItem(CATEGORIES_STORAGE_KEY);
    if (!stored) {
      const defaults = buildDefaultStandardCategories();
      categoryStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(defaults));
      memoryCategories = defaults.map((item) => ({ ...item }));
      return defaults;
    }

    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) {
      return buildDefaultStandardCategories();
    }

    const normalized = parsed
      .map((item) => normalizeApiCategory(item, meta))
      .filter((item): item is Category => item !== null);

    const hydrated = ensureStandardCategoriesSeeded(normalized);
    memoryCategories = hydrated.map((item) => ({ ...item }));
    return hydrated;
  } catch (error) {
    if (!allowMemoryFallback) throw error;
    return ensureStandardCategoriesSeeded(memoryCategories.map((item) => ({ ...item })));
  }
}

function writeLocalCategories(categories: Category[]): Category[] {
  const sorted = ensureStandardCategoriesSeeded(categories);
  memoryCategories = sorted.map((item) => ({ ...item }));

  if (categoryStorage) {
    try {
      categoryStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(sorted));
    } catch (error) {
      if (!allowMemoryFallback) throw error;
      // Ignora erro de quota mantendo em memória.
    }
  }

  return sorted;
}

function usesCategory(transaction: FinancialTransaction, category: Category): boolean {
  if (transaction.categoryId) return transaction.categoryId === category.id;
  return transaction.categoryType === 'CUSTOM' && transaction.context === category.context &&
    normalizeCategoryNameForComparison(transaction.category) === normalizeCategoryNameForComparison(category.name);
}

function generateLocalCategoryId(): string {
  return `cat-custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function extractApiErrorMessage(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const record = data as Record<string, unknown>;
  const apiMessage = record.message ?? record.error ?? record.detail;
  if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
    return apiMessage;
  }
  if (Array.isArray(apiMessage) && apiMessage.length > 0 && typeof apiMessage[0] === 'string') {
    return apiMessage[0];
  }
  return null;
}

function looksLikeLinkedTransactionsError(status: number | undefined, message: string | null): boolean {
  if (status === 409) return true;
  if (!message) return false;
  const normalized = message
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return (
    normalized.includes('transac') ||
    normalized.includes('lancament') ||
    normalized.includes('movimentac') ||
    normalized.includes('vinculad') ||
    normalized.includes('associad') ||
    normalized.includes('foreign key') ||
    normalized.includes('constraint')
  );
}

/**
 * Converte erros de domínio, rede ou API em mensagens amigáveis em português.
 */
export function getCategoryErrorMessage(error: unknown): string {
  if (isCategoryHasTransactionsError(error) || isStandardCategoryImmutableError(error)) {
    return error.message;
  }

  if (isAxiosError(error)) {
    const apiMessage = extractApiErrorMessage(error.response?.data);
    if (apiMessage) return apiMessage;

    if (!error.response) {
      return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
    }

    return 'Não foi possível concluir a operação com a categoria. Tente novamente.';
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return 'Ocorreu um erro inesperado ao gerenciar as categorias.';
}

/**
 * Lista categorias disponíveis (Padrão do sistema + Personalizadas do usuário).
 * Quando `EXPO_PUBLIC_API_URL` está configurada, consome
 * `GET /api/users/{userId}/categories?context=COMPANY|PERSONAL` (`CategoryController`).
 */
export async function listCategories(options?: {
  context?: CategoryContext;
  userId?: string;
}): Promise<Category[]> {
  const baseUrl = getAuthApiBaseUrl();
  const meta = readTransactionTypesMeta();

  if (baseUrl) {
    if (options?.context) {
      const api = await resolveAuthenticatedApiCall('GET', '', options?.userId);
      if (api) {
        const response = await apiClient.get<unknown>(api.url, {
          headers: api.headers,
          params: { context: options.context },
        });
        return sortCategories(extractApiList(response.data, meta));
      }
    } else {
      const [companyApi, personalApi] = await Promise.all([
        resolveAuthenticatedApiCall('GET', '', options?.userId),
        resolveAuthenticatedApiCall('GET', '', options?.userId),
      ]);

      if (companyApi && personalApi) {
        const [companyResponse, personalResponse] = await Promise.all([
          apiClient.get<unknown>(companyApi.url, {
            headers: companyApi.headers,
            params: { context: 'COMPANY' },
          }),
          apiClient.get<unknown>(personalApi.url, {
            headers: personalApi.headers,
            params: { context: 'PERSONAL' },
          }),
        ]);

        const combined = [
          ...extractApiList(companyResponse.data, meta),
          ...extractApiList(personalResponse.data, meta),
        ];

        const deduplicated = Array.from(
          new Map(combined.map((item) => [item.id, item])).values()
        );
        return sortCategories(deduplicated);
      }
    }
  }

  const allLocal = readLocalCategories();
  if (options?.context) {
    return allLocal.filter((item) => item.context === options.context);
  }
  return allLocal;
}

/**
 * Cria uma nova categoria personalizada (`POST /api/users/{userId}/categories`).
 */
export async function createCategory(
  payload: CategoryPayload,
  options?: { userId?: string }
): Promise<Category> {
  const trimmedName = payload.name.trim();
  const api = await resolveAuthenticatedApiCall('POST', '', options?.userId);

  if (api) {
    const response = await apiClient.post<unknown>(
      api.url,
      {
        name: trimmedName,
        context: payload.context,
      },
      { headers: api.headers }
    );

    const meta = readTransactionTypesMeta();
    const created = normalizeApiCategory(response.data, meta);
    if (!created) {
      throw new Error('Resposta inválida ao cadastrar a categoria.');
    }

    writeTransactionTypeMeta(created.id, payload.transactionType);
    return {
      ...created,
      origin: 'CUSTOM',
      transactionType: payload.transactionType,
      isActive: true,
    };
  }

  const current = readLocalCategories();
  const normalizedCandidate = normalizeCategoryNameForComparison(trimmedName);

  const duplicate = current.some(
    (item) =>
      item.context === payload.context &&
      normalizeCategoryNameForComparison(item.name) === normalizedCandidate
  );

  if (duplicate) {
    throw new Error(
      `Você já possui a categoria "${trimmedName}" no contexto ${getCategoryContextLabel(payload.context)}.`
    );
  }

  const now = new Date().toISOString();
  const created: Category = {
    id: generateLocalCategoryId(),
    name: trimmedName,
    context: payload.context,
    origin: 'CUSTOM',
    transactionType: payload.transactionType,
    userId: getApiUserId(options?.userId) ?? 'local-user',
    isActive: true,
    transactionsCount: 0,
    hasTransactions: false,
    createdAt: now,
    updatedAt: now,
  };

  writeTransactionTypeMeta(created.id, payload.transactionType);
  writeLocalCategories([...current, created]);
  return created;
}

/**
 * Atualiza uma categoria personalizada existente (`PUT /api/users/{userId}/categories/{categoryId}`).
 * Categorias padrão são fixas e têm edição bloqueada.
 */
export async function updateCategory(
  categoryId: string,
  payload: CategoryPayload,
  options?: { userId?: string }
): Promise<Category> {
  const trimmedName = payload.name.trim();
  const api = await resolveAuthenticatedApiCall(
    'PUT',
    `/${categoryId}`,
    options?.userId
  );

  if (api) {
    const response = await apiClient.put<unknown>(
      api.url,
      {
        name: trimmedName,
        context: payload.context,
      },
      { headers: api.headers }
    );

    const meta = readTransactionTypesMeta();
    const updated = normalizeApiCategory(response.data, meta);
    if (!updated) {
      throw new Error('Resposta inválida ao atualizar a categoria.');
    }

    writeTransactionTypeMeta(updated.id, payload.transactionType);
    return {
      ...updated,
      origin: 'CUSTOM',
      transactionType: payload.transactionType,
      isActive: true,
    };
  }

  const current = readLocalCategories();
  const existing = current.find((item) => item.id === categoryId);

  if (!existing) {
    throw new Error('Categoria personalizada não encontrada.');
  }

  if (existing.origin === 'STANDARD') {
    throw new StandardCategoryImmutableError('edit');
  }

  const normalizedCandidate = normalizeCategoryNameForComparison(trimmedName);
  const duplicate = current.some(
    (item) =>
      item.id !== categoryId &&
      item.context === payload.context &&
      normalizeCategoryNameForComparison(item.name) === normalizedCandidate
  );

  if (duplicate) {
    throw new Error(
      `Você já possui a categoria "${trimmedName}" no contexto ${getCategoryContextLabel(payload.context)}.`
    );
  }

  const now = new Date().toISOString();
  const updatedCategory: Category = {
    ...existing,
    name: trimmedName,
    context: payload.context,
    transactionType: payload.transactionType,
    updatedAt: now,
  };

  // Os lançamentos anteriores à F4.7 guardam apenas o nome. Preserve o vínculo
  // por ID antes de alterar o nome ou contexto, mantendo os dados históricos.
  const transactions = readLocalTransactions();
  if (transactions.some(item => !item.categoryId && usesCategory(item, existing))) {
    writeLocalTransactions(transactions.map(item => !item.categoryId && usesCategory(item, existing)
      ? { ...item, categoryId }
      : item));
  }
  writeTransactionTypeMeta(categoryId, payload.transactionType);
  writeLocalCategories(
    current.map((item) => (item.id === categoryId ? updatedCategory : item))
  );

  return updatedCategory;
}

/**
 * Exclui uma categoria personalizada (`DELETE /api/users/{userId}/categories/{categoryId}`).
 * Bloqueia categorias padrão e categorias personalizadas com transações vinculadas.
 */
export async function deleteCategory(
  category: Category,
  options?: { userId?: string }
): Promise<void> {
  if (category.origin === 'STANDARD') {
    throw new StandardCategoryImmutableError('delete');
  }

  if (categoryHasLinkedTransactions(category)) {
    throw new CategoryHasTransactionsError(category.transactionsCount);
  }

  const api = await resolveAuthenticatedApiCall(
    'DELETE',
    `/${category.id}`,
    options?.userId
  );

  if (api) {
    try {
      await apiClient.delete(api.url, { headers: api.headers });
      writeTransactionTypeMeta(category.id, null);
      return;
    } catch (error) {
      if (isAxiosError(error)) {
        const message = extractApiErrorMessage(error.response?.data);
        if (looksLikeLinkedTransactionsError(error.response?.status, message)) {
          throw new CategoryHasTransactionsError(
            category.transactionsCount,
            message ?? undefined
          );
        }
      }
      throw error;
    }
  }

  const current = readLocalCategories();
  const existing = current.find((item) => item.id === category.id);

  if (!existing) {
    throw new Error('Categoria personalizada não encontrada.');
  }

  if (existing.origin === 'STANDARD') {
    throw new StandardCategoryImmutableError('delete');
  }

  const linkedCount = readLocalTransactions().filter(item => usesCategory(item, existing)).length;
  if (linkedCount || categoryHasLinkedTransactions(existing)) {
    throw new CategoryHasTransactionsError(Math.max(linkedCount, existing.transactionsCount));
  }

  writeTransactionTypeMeta(category.id, null);
  writeLocalCategories(current.filter((item) => item.id !== category.id));
}
