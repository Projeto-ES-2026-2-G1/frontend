import { isAxiosError } from 'axios';
import { apiClient, isMockApiMode } from '@shared/api';
import {
  getAppStorageItem,
  removeAppStorageItem,
  setAppStorageItem,
} from '@shared/storage';
import {
  buildAuthApiUrl,
  buildAuthHeaders,
  getAuthApiBaseUrl,
  getAuthToken,
  getAuthUserId,
} from '@features/auth/service/auth-session';
import type { Company, CompanyPayload } from '../types';
import {
  normalizeCnpjDigits,
  normalizeCompanyBusinessType,
} from '../validation';

const COMPANIES_STORAGE_KEY_PREFIX = 'simplimei:companies:v1';
const ACTIVE_COMPANY_STORAGE_KEY = 'simplimei:active-company-id:v1';

const DEFAULT_MOCK_COMPANIES: Company[] = [
  {
    id: 'company-principal-1',
    name: 'Minha empresa',
    tradeName: null,
    businessType: 'OUTROS',
    cnpj: null,
    isPrimary: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

const memoryCompaniesByKey = new Map<string, Company[]>();
let memoryActiveCompanyId: string | null = null;

function buildCompaniesStorageKey(userId?: string): string {
  const normalized = userId?.trim();
  return normalized
    ? `${COMPANIES_STORAGE_KEY_PREFIX}:${normalized}`
    : COMPANIES_STORAGE_KEY_PREFIX;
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
): Promise<{ url: string; headers: Record<string, string>; userId: string } | null> {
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
    `/api/users/${userId}/companies${suffix}`
  );
  const headers = await buildAuthHeaders(method, url, token);
  return { url, headers, userId };
}

function normalizeOptionalString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Normaliza respostas da API (`CompanyResponse`) ou registros locais
 * para a entidade `Company` usada no front-end.
 */
function normalizeApiCompany(raw: unknown): Company | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;

  const rawId = record.id ?? record._id;
  const rawName = record.name ?? record.nome ?? record.razaoSocial;

  if ((typeof rawId !== 'string' && typeof rawId !== 'number') || typeof rawName !== 'string') {
    return null;
  }

  const rawCnpj = normalizeOptionalString(record.cnpj);

  return {
    id: String(rawId),
    name: rawName.trim(),
    tradeName: normalizeOptionalString(
      record.fantasyName ??
        record.fantasy_name ??
        record.tradeName ??
        record.trade_name ??
        record.nomeFantasia ??
        record.nome_fantasia
    ),
    businessType: normalizeCompanyBusinessType(
      record.businessType ?? record.business_type ?? record.tipoNegocio ?? record.tipo_negocio
    ),
    cnpj: rawCnpj ? normalizeCnpjDigits(rawCnpj) : null,
    isPrimary: Boolean(
      record.primaryCompany ??
        record.primary_company ??
        record.isPrimary ??
        record.is_primary ??
        record.principal
    ),
    createdAt: normalizeOptionalString(record.createdAt ?? record.created_at) ?? undefined,
    updatedAt: normalizeOptionalString(record.updatedAt ?? record.updated_at) ?? undefined,
  };
}

function extractApiList(data: unknown): Company[] {
  const candidates = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>).data)
      ? ((data as Record<string, unknown>).data as unknown[])
      : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>).companies)
        ? ((data as Record<string, unknown>).companies as unknown[])
        : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>).empresas)
          ? ((data as Record<string, unknown>).empresas as unknown[])
          : [];

  return candidates
    .map(normalizeApiCompany)
    .filter((item): item is Company => item !== null);
}

function ensureSinglePrimary(companies: Company[], preferredPrimaryId?: string): Company[] {
  if (companies.length === 0) return [];

  let primaryId = preferredPrimaryId;
  if (!primaryId || !companies.some((company) => company.id === primaryId)) {
    const existingPrimary = companies.find((company) => company.isPrimary);
    primaryId = existingPrimary ? existingPrimary.id : companies[0].id;
  }

  return companies.map((company) => ({
    ...company,
    isPrimary: company.id === primaryId,
  }));
}

function readCachedCompanies(userId?: string, seedMockDefaults = false): Company[] {
  const storageKey = buildCompaniesStorageKey(userId);
  const fallback = seedMockDefaults
    ? DEFAULT_MOCK_COMPANIES.map((company) => ({ ...company }))
    : [];

  try {
    const stored = getAppStorageItem(storageKey);
    if (!stored) {
      const mem = memoryCompaniesByKey.get(storageKey);
      if (mem) {
        return mem.map((company) => ({ ...company }));
      }
      if (seedMockDefaults) {
        setAppStorageItem(storageKey, JSON.stringify(fallback));
        memoryCompaniesByKey.set(storageKey, fallback);
      }
      return fallback;
    }

    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) {
      return fallback;
    }

    const normalized = ensureSinglePrimary(
      parsed
        .map(normalizeApiCompany)
        .filter((item): item is Company => item !== null)
    );
    memoryCompaniesByKey.set(storageKey, normalized);
    return normalized.map((company) => ({ ...company }));
  } catch {
    return (memoryCompaniesByKey.get(storageKey) ?? fallback).map((company) => ({
      ...company,
    }));
  }
}

function writeCachedCompanies(
  companies: Company[],
  userId?: string,
  preferredPrimaryId?: string
): Company[] {
  const storageKey = buildCompaniesStorageKey(userId);
  const normalized = ensureSinglePrimary(companies, preferredPrimaryId);
  memoryCompaniesByKey.set(
    storageKey,
    normalized.map((company) => ({ ...company }))
  );
  setAppStorageItem(storageKey, JSON.stringify(normalized));
  return normalized;
}

function buildApiCompanyRequestBody(payload: CompanyPayload) {
  return {
    name: payload.name.trim(),
    fantasyName: payload.tradeName?.trim() || null,
    businessType: normalizeCompanyBusinessType(payload.businessType),
    cnpj: payload.cnpj ? normalizeCnpjDigits(payload.cnpj) : null,
    primaryCompany: payload.isPrimary,
  };
}

export function readStoredActiveCompanyId(): string | null {
  try {
    return getAppStorageItem(ACTIVE_COMPANY_STORAGE_KEY) ?? memoryActiveCompanyId;
  } catch {
    return memoryActiveCompanyId;
  }
}

export function writeStoredActiveCompanyId(companyId: string | null): void {
  memoryActiveCompanyId = companyId;

  if (companyId) {
    setAppStorageItem(ACTIVE_COMPANY_STORAGE_KEY, companyId);
  } else {
    removeAppStorageItem(ACTIVE_COMPANY_STORAGE_KEY);
  }
}

/**
 * Converte erros de rede ou de API em mensagens claras para o usuário.
 */
export function getCompanyErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data;
    if (data && typeof data === 'object') {
      const record = data as Record<string, unknown>;
      const apiMessage = record.message ?? record.error ?? record.detail;
      if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
        if (apiMessage.toLowerCase().includes('cnpj')) {
          return 'Este CNPJ já está cadastrado em outra empresa.';
        }
        return apiMessage;
      }
      if (Array.isArray(apiMessage) && apiMessage.length > 0 && typeof apiMessage[0] === 'string') {
        return apiMessage[0];
      }
    }

    if (error.response?.status === 409) {
      return 'Este CNPJ já está cadastrado em outra empresa.';
    }

    if (!error.response) {
      return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
    }

    return 'Não foi possível concluir a operação com a empresa. Tente novamente.';
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return 'Ocorreu um erro inesperado ao gerenciar as empresas.';
}

function generateLocalCompanyId(): string {
  return `company-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Lista todas as empresas cadastradas pelo usuário (`GET /api/users/{userId}/companies`).
 */
export async function listCompanies(userId?: string): Promise<Company[]> {
  const api = await resolveAuthenticatedApiCall('GET', '', userId);
  if (api) {
    const response = await apiClient.get<unknown>(api.url, { headers: api.headers });
    return ensureSinglePrimary(extractApiList(response.data));
  }

  return readCachedCompanies(undefined, true);
}

/**
 * Busca uma empresa específica do usuário (`GET /api/users/{userId}/companies/{companyId}`).
 */
export async function getCompany(id: string, userId?: string): Promise<Company> {
  const api = await resolveAuthenticatedApiCall('GET', `/${id}`, userId);
  if (api) {
    const response = await apiClient.get<unknown>(api.url, { headers: api.headers });
    const company = normalizeApiCompany(response.data);
    if (!company) {
      throw new Error('Resposta inválida ao consultar a empresa.');
    }
    return company;
  }

  const found = readCachedCompanies(undefined, true).find((item) => item.id === id);
  if (!found) {
    throw new Error('Empresa não encontrada.');
  }
  return found;
}

/**
 * Cria uma nova empresa (`POST /api/users/{userId}/companies`).
 */
export async function createCompany(
  payload: CompanyPayload,
  userId?: string
): Promise<Company> {
  const api = await resolveAuthenticatedApiCall('POST', '', userId);
  if (api) {
    const response = await apiClient.post<unknown>(
      api.url,
      buildApiCompanyRequestBody(payload),
      { headers: api.headers }
    );
    const created = normalizeApiCompany(response.data);
    if (!created) {
      throw new Error('Resposta inválida ao cadastrar a empresa.');
    }
    return created;
  }

  const current = readCachedCompanies(undefined, true);
  const now = new Date().toISOString();
  const shouldBePrimary = payload.isPrimary || current.length === 0;

  const created: Company = {
    id: generateLocalCompanyId(),
    name: payload.name.trim(),
    tradeName: payload.tradeName?.trim() || null,
    businessType: normalizeCompanyBusinessType(payload.businessType),
    cnpj: payload.cnpj ? normalizeCnpjDigits(payload.cnpj) : null,
    isPrimary: shouldBePrimary,
    createdAt: now,
    updatedAt: now,
  };

  const persisted = writeCachedCompanies(
    [
      ...current.map((item) =>
        shouldBePrimary ? { ...item, isPrimary: false } : item
      ),
      created,
    ],
    undefined,
    shouldBePrimary ? created.id : undefined
  );

  return persisted.find((item) => item.id === created.id) ?? created;
}

/**
 * Atualiza uma empresa existente (`PUT /api/users/{userId}/companies/{companyId}`).
 */
export async function updateCompany(
  id: string,
  payload: CompanyPayload,
  userId?: string
): Promise<Company> {
  const api = await resolveAuthenticatedApiCall('PUT', `/${id}`, userId);
  if (api) {
    const response = await apiClient.put<unknown>(
      api.url,
      buildApiCompanyRequestBody(payload),
      { headers: api.headers }
    );
    const updated = normalizeApiCompany(response.data);
    if (!updated) {
      throw new Error('Resposta inválida ao atualizar a empresa.');
    }
    return updated;
  }

  const current = readCachedCompanies(undefined, true);
  const existing = current.find((item) => item.id === id);
  if (!existing) {
    throw new Error('Empresa não encontrada.');
  }

  const now = new Date().toISOString();
  const updatedList = current.map((item) => {
    if (item.id !== id) {
      return payload.isPrimary ? { ...item, isPrimary: false } : item;
    }

    return {
      ...item,
      name: payload.name.trim(),
      tradeName: payload.tradeName?.trim() || null,
      businessType: normalizeCompanyBusinessType(payload.businessType),
      cnpj: payload.cnpj ? normalizeCnpjDigits(payload.cnpj) : null,
      isPrimary: payload.isPrimary || existing.isPrimary,
      updatedAt: now,
    };
  });

  const persisted = writeCachedCompanies(
    updatedList,
    undefined,
    payload.isPrimary ? id : undefined
  );
  return persisted.find((item) => item.id === id) ?? existing;
}

/**
 * Define a empresa informada como principal via `PUT /api/users/{userId}/companies/{companyId}`
 * com `primaryCompany: true` (o back-end rebaixa automaticamente a principal anterior).
 */
export async function setPrimaryCompany(
  id: string,
  existingCompany?: Company,
  userId?: string
): Promise<Company[]> {
  if (!isMockApiMode()) {
    const resolvedUserId = getApiUserId(userId) ?? undefined;
    const target = existingCompany ?? (await getCompany(id, resolvedUserId));

    await updateCompany(
      id,
      {
        name: target.name,
        tradeName: target.tradeName,
        businessType: target.businessType,
        cnpj: target.cnpj,
        isPrimary: true,
      },
      resolvedUserId
    );
    return listCompanies(resolvedUserId);
  }

  const current = readCachedCompanies(undefined, true);
  if (!current.some((item) => item.id === id)) {
    throw new Error('Empresa não encontrada.');
  }

  const now = new Date().toISOString();
  const updated = current.map((item) => ({
    ...item,
    isPrimary: item.id === id,
    updatedAt: item.id === id || item.isPrimary ? now : item.updatedAt,
  }));

  return writeCachedCompanies(updated, undefined, id);
}

/**
 * Sincroniza a primeira empresa criada no cadastro inicial como empresa ativa padrão
 * (e no cache local quando em modo mock).
 */
export function syncInitialCompanyLocally(
  company: Company,
  _userId?: string
): Company[] {
  const normalizedCompany: Company = {
    ...company,
    businessType: normalizeCompanyBusinessType(company.businessType),
    isPrimary: true,
  };
  writeStoredActiveCompanyId(normalizedCompany.id);
  if (isMockApiMode()) {
    return writeCachedCompanies([normalizedCompany], undefined, normalizedCompany.id);
  }
  return [normalizedCompany];
}

/**
 * Limpa a empresa ativa selecionada e o cache local de empresas (usado no logout).
 */
export function clearLocalCompaniesCache(): void {
  memoryActiveCompanyId = null;
  memoryCompaniesByKey.clear();
  removeAppStorageItem(ACTIVE_COMPANY_STORAGE_KEY);
  removeAppStorageItem(COMPANIES_STORAGE_KEY_PREFIX);
}
