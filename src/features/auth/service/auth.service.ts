import { isAxiosError } from 'axios';
import { apiClient, queryClient } from '@shared/api';
import { syncInitialCompanyLocally } from '@features/companies/service';
import type {
  AccessTokenIssueResponse,
  AuthAdapter,
  AuthSession,
  AuthUser,
  BusinessType,
  DefaultBankAccount,
  DefaultBankAccountCreatePayload,
  InitialCompanyCreatePayload,
  InitialCompanyResponse,
  LoginRequestPayload,
  RegisterWithCompanyPayload,
  RegisterWithCompanyResult,
  UserRegistrationRequestPayload,
  UserRegistrationResponse,
} from '../types';
import { BUSINESS_TYPE_OPTIONS } from '../types';
import { normalizeLoginIdentifier, onlyDigits } from '../validation';
import { clearDpopKeyPair, createDpopProof } from './dpop';

const AUTH_SESSION_STORAGE_KEY = 'simplimei:auth:session:v1';
const MOCK_USERS_STORAGE_KEY = 'simplimei:auth:mock-users:v1';
const MOCK_BANK_ACCOUNTS_STORAGE_KEY = 'simplimei:auth:mock-bank-accounts:v1';
const SIMULATED_DELAY_MS = 350;

const DEFAULT_FINANCIAL_INSTITUTION = 'Carteira padrão';

const DEMO_MOCK_USER: StoredMockUser = {
  id: '00000000-0000-4000-8000-000000000001',
  document: '52998224725',
  name: 'Usuário Demonstração',
  email: 'demo@simplimei.com',
  phone: '11999999999',
  password: '12345678',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

interface StoredMockUser extends AuthUser {
  password: string;
}

let customAdapter: AuthAdapter | null = null;
let memorySession: AuthSession | null = null;
let memoryMockUsers: StoredMockUser[] = [{ ...DEMO_MOCK_USER }];
let memoryMockBankAccounts: Record<string, DefaultBankAccount[]> = {};
const sessionListeners = new Set<() => void>();
const inFlightDefaultAccounts = new Map<string, Promise<DefaultBankAccount[]>>();

function hasWebStorage(): boolean {
  return (
    typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
  );
}

function getApiBaseUrl(): string | null {
  const mode = process.env.EXPO_PUBLIC_API_MODE?.trim().toLowerCase();
  if (mode === 'mock') return null;

  const raw = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, '');
}

/**
 * Resolve a URL completa para endpoints `/api/...` evitando duplicação
 * caso `EXPO_PUBLIC_API_URL` já termine em `/api`.
 */
function buildApiUrl(baseUrl: string, apiPath: string): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;

  if (normalizedBase.endsWith('/api') && normalizedPath.startsWith('/api/')) {
    return `${normalizedBase}${normalizedPath.slice(4)}`;
  }
  return `${normalizedBase}${normalizedPath}`;
}

function getBusinessTypeLabel(businessType: BusinessType): string {
  return (
    BUSINESS_TYPE_OPTIONS.find((option) => option.value === businessType)
      ?.label ?? 'Outros'
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function createLocalUuid(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function notifySessionListeners(): void {
  sessionListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignora erro isolado de ouvinte.
    }
  });
}

function parseStoredSession(raw: string | null): AuthSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof parsed.token !== 'string' ||
      !parsed.token.trim() ||
      typeof parsed.userId !== 'string' ||
      !parsed.userId.trim()
    ) {
      return null;
    }
    return {
      token: parsed.token,
      userId: parsed.userId,
      createdAt:
        typeof parsed.createdAt === 'string' ? parsed.createdAt : undefined,
      user: parsed.user ?? null,
    };
  } catch {
    return null;
  }
}

/**
 * Lê a sessão autenticada persistida em `localStorage` (Web) ou em memória.
 */
export function getAuthSession(): AuthSession | null {
  if (hasWebStorage()) {
    try {
      const stored = parseStoredSession(
        window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY)
      );
      memorySession = stored;
      return stored;
    } catch {
      return memorySession;
    }
  }
  return memorySession;
}

/**
 * Persiste token, `userId` e dados básicos do usuário em storage local e memória.
 */
export function saveAuthSession(session: AuthSession): void {
  memorySession = session;

  if (hasWebStorage()) {
    try {
      window.localStorage.setItem(
        AUTH_SESSION_STORAGE_KEY,
        JSON.stringify(session)
      );
    } catch {
      // Mantém sessão em memória caso o storage esteja bloqueado.
    }
  }

  notifySessionListeners();
}

/**
 * Limpa a sessão persistida localmente, o par de chaves DPoP e o cache de queries.
 */
export function clearAuthSession(): void {
  memorySession = null;
  clearDpopKeyPair();

  if (hasWebStorage()) {
    try {
      window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    } catch {
      // Ignora erro de storage.
    }
  }

  queryClient.clear();
  notifySessionListeners();
}

export function getAuthToken(): string | null {
  return getAuthSession()?.token ?? null;
}

export function getAuthUserId(): string | null {
  return getAuthSession()?.userId ?? null;
}

export function getAuthUser(): AuthUser | null {
  return getAuthSession()?.user ?? null;
}

export function subscribeAuthSession(listener: () => void): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

/**
 * Marca uma sessão como ativa. Mantém compatibilidade com fluxos legados/mobile
 * quando chamado sem argumentos e também aceita dados reais de sessão.
 */
export function logIn(session?: Partial<AuthSession>): void {
  saveAuthSession({
    token: session?.token ?? `local-session-${Date.now()}`,
    userId: session?.userId ?? DEMO_MOCK_USER.id,
    createdAt: session?.createdAt ?? new Date().toISOString(),
    user: session?.user ?? null,
  });
}

/**
 * Encerra a sessão atual removendo token e `userId` do storage local.
 */
export function logOut(): void {
  clearAuthSession();
}

/**
 * Indica se há uma sessão autenticada ativa (com token persistido).
 */
export function isLoggedIn(): boolean {
  return Boolean(getAuthSession()?.token);
}

/**
 * Rota padrão pós-login / pós-cadastro.
 * Centralizada para integração futura com a seleção inicial de categorias (#52).
 */
export function getPostAuthRoute(): '/dashboard' {
  return '/dashboard';
}

function translateKnownBackendMessage(message: string): string {
  const normalized = message.trim().toLowerCase();

  if (normalized.includes('document already registered')) {
    return 'Este CPF ou CNPJ já está cadastrado.';
  }
  if (normalized.includes('email already registered')) {
    return 'Este e-mail já está cadastrado.';
  }
  if (normalized.includes('already registered')) {
    return 'Já existe uma conta cadastrada com este CPF/CNPJ ou e-mail.';
  }
  if (
    normalized.includes('invalid credentials') ||
    normalized.includes('unauthorized')
  ) {
    return 'Identificador ou senha inválidos. Verifique seus dados e tente novamente.';
  }
  if (normalized.includes('dpop')) {
    return 'Não foi possível validar a segurança da requisição. Tente novamente.';
  }

  return message.trim();
}

/**
 * Converte erros HTTP/rede da API de autenticação em mensagens claras para o usuário.
 */
export function getAuthErrorMessage(
  error: unknown,
  fallback = 'Não foi possível concluir a operação. Tente novamente.'
): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as
      | {
          message?: unknown;
          error?: unknown;
          detail?: unknown;
          errors?: unknown;
        }
      | undefined;

    if (typeof data?.message === 'string' && data.message.trim()) {
      return translateKnownBackendMessage(data.message);
    }

    if (typeof data?.detail === 'string' && data.detail.trim()) {
      return translateKnownBackendMessage(data.detail);
    }

    if (Array.isArray(data?.errors) && data.errors.length > 0) {
      const firstError = data.errors[0];
      if (typeof firstError === 'string' && firstError.trim()) {
        return translateKnownBackendMessage(firstError);
      }
      if (
        firstError &&
        typeof firstError === 'object' &&
        typeof (firstError as { message?: unknown }).message === 'string'
      ) {
        return translateKnownBackendMessage(
          (firstError as { message: string }).message
        );
      }
    }

    if (typeof data?.error === 'string' && data.error.trim()) {
      return translateKnownBackendMessage(data.error);
    }

    const status = error.response?.status;
    if (status === 401) {
      return 'Identificador ou senha inválidos. Verifique seus dados e tente novamente.';
    }
    if (status === 409) {
      return 'Já existe uma conta cadastrada com este CPF/CNPJ ou e-mail.';
    }
    if (status === 400 || status === 422) {
      return 'Verifique os dados informados e tente novamente.';
    }
    if (status && status >= 500) {
      return 'O servidor encontrou um erro temporário. Tente novamente em instantes.';
    }
    if (error.code === 'ECONNABORTED' || !error.response) {
      return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return translateKnownBackendMessage(error.message);
  }

  return fallback;
}

async function buildAuthHeaders(
  method: string,
  url: string,
  token?: string
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};

  if (token) {
    headers.Authorization = `DPoP ${token}`;
  }

  const dpopProof = await createDpopProof(method, url, token);
  if (dpopProof) {
    headers.DPoP = dpopProof;
  }

  return headers;
}

function createHttpAuthAdapter(baseUrl: string): AuthAdapter {
  return {
    async login(
      payload: LoginRequestPayload
    ): Promise<AccessTokenIssueResponse> {
      const url = buildApiUrl(baseUrl, '/api/auth/login');
      const headers = await buildAuthHeaders('POST', url);
      const response = await apiClient.post<AccessTokenIssueResponse>(
        url,
        {
          identifier: payload.identifier,
          password: payload.password,
        },
        { headers }
      );
      return response.data;
    },

    async register(
      payload: UserRegistrationRequestPayload
    ): Promise<UserRegistrationResponse> {
      const url = buildApiUrl(baseUrl, '/api/auth/register');
      const headers = await buildAuthHeaders('POST', url);
      const response = await apiClient.post<UserRegistrationResponse>(
        url,
        {
          document: payload.document,
          name: payload.name,
          password: payload.password,
          email: payload.email,
          phone: payload.phone || null,
        },
        { headers }
      );
      return response.data;
    },

    async getMe(token: string): Promise<AuthUser> {
      const url = buildApiUrl(baseUrl, '/api/auth/me');
      const headers = await buildAuthHeaders('GET', url, token);
      const response = await apiClient.get<AuthUser>(url, { headers });
      return response.data;
    },

    async createInitialCompany(
      userId: string,
      token: string,
      payload: InitialCompanyCreatePayload
    ): Promise<InitialCompanyResponse> {
      const url = buildApiUrl(baseUrl, `/api/users/${userId}/companies`);
      const headers = await buildAuthHeaders('POST', url, token);
      const response = await apiClient.post<InitialCompanyResponse>(
        url,
        {
          name: payload.name,
          fantasyName: payload.fantasyName || null,
          businessType: payload.businessType,
          cnpj: payload.cnpj || null,
          primaryCompany: payload.primaryCompany,
        },
        { headers }
      );
      return response.data;
    },

    async listBankAccounts(
      userId: string,
      token: string
    ): Promise<DefaultBankAccount[]> {
      const url = buildApiUrl(baseUrl, `/api/users/${userId}/bank-accounts`);
      const headers = await buildAuthHeaders('GET', url, token);
      const response = await apiClient.get<DefaultBankAccount[]>(url, {
        headers,
      });
      return Array.isArray(response.data) ? response.data : [];
    },

    async createBankAccount(
      userId: string,
      token: string,
      payload: DefaultBankAccountCreatePayload
    ): Promise<DefaultBankAccount> {
      const url = buildApiUrl(baseUrl, `/api/users/${userId}/bank-accounts`);
      const headers = await buildAuthHeaders('POST', url, token);
      const response = await apiClient.post<DefaultBankAccount>(url, payload, {
        headers,
      });
      return response.data;
    },
  };
}

function readMockUsers(): StoredMockUser[] {
  if (!hasWebStorage()) {
    return memoryMockUsers.map((user) => ({ ...user }));
  }

  try {
    const raw = window.localStorage.getItem(MOCK_USERS_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(
        MOCK_USERS_STORAGE_KEY,
        JSON.stringify(memoryMockUsers)
      );
      return memoryMockUsers.map((user) => ({ ...user }));
    }

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return memoryMockUsers.map((user) => ({ ...user }));
    }

    return parsed as StoredMockUser[];
  } catch {
    return memoryMockUsers.map((user) => ({ ...user }));
  }
}

function writeMockUsers(users: StoredMockUser[]): void {
  memoryMockUsers = users.map((user) => ({ ...user }));
  if (!hasWebStorage()) return;

  try {
    window.localStorage.setItem(MOCK_USERS_STORAGE_KEY, JSON.stringify(users));
  } catch {
    // Ignora erro de storage.
  }
}

function readMockBankAccounts(): Record<string, DefaultBankAccount[]> {
  if (!hasWebStorage()) {
    return { ...memoryMockBankAccounts };
  }

  try {
    const raw = window.localStorage.getItem(MOCK_BANK_ACCOUNTS_STORAGE_KEY);
    if (!raw) return { ...memoryMockBankAccounts };
    const parsed = JSON.parse(raw) as Record<string, DefaultBankAccount[]>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return { ...memoryMockBankAccounts };
  }
}

function writeMockBankAccounts(
  map: Record<string, DefaultBankAccount[]>
): void {
  memoryMockBankAccounts = { ...map };
  if (!hasWebStorage()) return;

  try {
    window.localStorage.setItem(
      MOCK_BANK_ACCOUNTS_STORAGE_KEY,
      JSON.stringify(map)
    );
  } catch {
    // Ignora erro de storage.
  }
}

function toPublicUser(user: StoredMockUser): AuthUser {
  return {
    id: user.id,
    document: user.document,
    name: user.name,
    email: user.email,
    phone: user.phone,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function encodeMockToken(userId: string): string {
  return `mock-token:${userId}:${Date.now().toString(36)}`;
}

function extractUserIdFromMockToken(token: string): string | null {
  const parts = token.split(':');
  if (parts.length >= 2 && parts[0] === 'mock-token') {
    return parts[1];
  }
  return null;
}

/**
 * Fallback local utilizado quando `EXPO_PUBLIC_API_URL` não está configurada
 * (ou `EXPO_PUBLIC_API_MODE=mock`), simulando os contratos reais da `dev` do back-end.
 */
const localFallbackAdapter: AuthAdapter = {
  async login(
    payload: LoginRequestPayload
  ): Promise<AccessTokenIssueResponse> {
    await wait(SIMULATED_DELAY_MS);

    const normalizedIdentifier = normalizeLoginIdentifier(payload.identifier);
    const users = readMockUsers();
    const matched = users.find(
      (user) =>
        user.email.toLowerCase() === normalizedIdentifier ||
        onlyDigits(user.document) === normalizedIdentifier
    );

    if (!matched || matched.password !== payload.password) {
      throw new Error(
        'Identificador ou senha inválidos. Verifique seus dados e tente novamente.'
      );
    }

    return {
      token: encodeMockToken(matched.id),
      createdAt: new Date().toISOString(),
    };
  },

  async register(
    payload: UserRegistrationRequestPayload
  ): Promise<UserRegistrationResponse> {
    await wait(SIMULATED_DELAY_MS);

    const documentDigits = onlyDigits(payload.document);
    const normalizedEmail = payload.email.trim().toLowerCase();
    const users = readMockUsers();

    if (users.some((user) => onlyDigits(user.document) === documentDigits)) {
      throw new Error('Este CPF ou CNPJ já está cadastrado.');
    }

    if (users.some((user) => user.email.toLowerCase() === normalizedEmail)) {
      throw new Error('Este e-mail já está cadastrado.');
    }

    const now = new Date().toISOString();
    const userId = createLocalUuid();
    const newUser: StoredMockUser = {
      id: userId,
      document: documentDigits,
      name: payload.name.trim(),
      email: normalizedEmail,
      phone: payload.phone?.trim() || null,
      password: payload.password,
      createdAt: now,
      updatedAt: now,
    };

    writeMockUsers([...users, newUser]);

    return {
      userId,
      token: encodeMockToken(userId),
      createdAt: now,
    };
  },

  async getMe(token: string): Promise<AuthUser> {
    const userId = extractUserIdFromMockToken(token);
    const users = readMockUsers();
    const matched = userId
      ? users.find((user) => user.id === userId)
      : users[0];

    if (!matched) {
      throw new Error('Sessão inválida ou expirada. Faça login novamente.');
    }

    return toPublicUser(matched);
  },

  async createInitialCompany(
    userId: string,
    _token: string,
    payload: InitialCompanyCreatePayload
  ): Promise<InitialCompanyResponse> {
    await wait(200);

    return {
      id: createLocalUuid(),
      name: payload.name.trim(),
      fantasyName: payload.fantasyName?.trim() || null,
      businessType: payload.businessType,
      cnpj: payload.cnpj ? onlyDigits(payload.cnpj) : null,
      userId,
      primaryCompany: payload.primaryCompany,
    };
  },

  async listBankAccounts(userId: string): Promise<DefaultBankAccount[]> {
    const all = readMockBankAccounts();
    return all[userId] ?? [];
  },

  async createBankAccount(
    userId: string,
    _token: string,
    payload: DefaultBankAccountCreatePayload
  ): Promise<DefaultBankAccount> {
    const all = readMockBankAccounts();
    const existing = all[userId] ?? [];
    const created: DefaultBankAccount = {
      id: createLocalUuid(),
      name: payload.name,
      financialInstitution: payload.financialInstitution,
      initialBalance: payload.initialBalance,
      currentBalance: payload.initialBalance,
      initialBalanceUpdatedAt: new Date().toISOString(),
      context: payload.context,
      userId,
    };
    all[userId] = [...existing, created];
    writeMockBankAccounts(all);
    return created;
  },
};

function resolveAuthAdapter(): AuthAdapter {
  if (customAdapter) {
    return customAdapter;
  }

  const baseUrl = getApiBaseUrl();
  if (baseUrl) {
    return createHttpAuthAdapter(baseUrl);
  }

  return localFallbackAdapter;
}

/**
 * Permite injetar um adaptador de autenticação customizado (ex.: camada F0 ou testes).
 */
export function configureAuthAdapter(implementation: AuthAdapter): void {
  customAdapter = implementation;
}

/**
 * Restaura a resolução padrão de adaptador (API por `EXPO_PUBLIC_API_URL` ou fallback local).
 */
export function clearAuthAdapter(): void {
  customAdapter = null;
}

/**
 * Indica se o serviço de autenticação está apontando para uma API/adaptador real.
 */
export function isAuthApiConfigured(): boolean {
  return Boolean(customAdapter || getApiBaseUrl());
}

/**
 * Garante que o usuário possua ao menos uma conta bancária padrão em cada contexto
 * (`PERSONAL` e `COMPANY`) via `/api/users/{userId}/bank-accounts`.
 * Projetado para execução em segundo plano após login e cadastro inicial.
 */
export async function ensureDefaultAccounts(
  userId: string
): Promise<DefaultBankAccount[]> {
  const existingPromise = inFlightDefaultAccounts.get(userId);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async () => {
    const token = getAuthToken();
    if (!token) {
      return [];
    }

    const adapter = resolveAuthAdapter();
    const accounts = await adapter.listBankAccounts(userId, token);
    const hasPersonal = accounts.some(
      (account) => account.context === 'PERSONAL'
    );
    const hasCompany = accounts.some(
      (account) => account.context === 'COMPANY'
    );

    const created: DefaultBankAccount[] = [];

    if (!hasPersonal) {
      created.push(
        await adapter.createBankAccount(userId, token, {
          name: 'Conta pessoal',
          financialInstitution: DEFAULT_FINANCIAL_INSTITUTION,
          initialBalance: 0,
          context: 'PERSONAL',
        })
      );
    }

    if (!hasCompany) {
      created.push(
        await adapter.createBankAccount(userId, token, {
          name: 'Conta da empresa',
          financialInstitution: DEFAULT_FINANCIAL_INSTITUTION,
          initialBalance: 0,
          context: 'COMPANY',
        })
      );
    }

    return [...accounts, ...created];
  })().finally(() => {
    inFlightDefaultAccounts.delete(userId);
  });

  inFlightDefaultAccounts.set(userId, task);
  return task;
}

/**
 * Autentica o usuário via `POST /api/auth/login`, consulta `GET /api/auth/me`
 * para recuperar `userId` e perfil, persiste a sessão localmente e dispara
 * `ensureDefaultAccounts(userId)` em segundo plano.
 */
export async function authenticateWithCredentials(
  credentials: LoginRequestPayload
): Promise<AuthSession> {
  const adapter = resolveAuthAdapter();
  const normalizedIdentifier = normalizeLoginIdentifier(credentials.identifier);

  try {
    const loginResult = await adapter.login({
      identifier: normalizedIdentifier,
      password: credentials.password,
    });

    const user = await adapter.getMe(loginResult.token);

    const session: AuthSession = {
      token: loginResult.token,
      userId: user.id,
      createdAt: loginResult.createdAt,
      user,
    };

    saveAuthSession(session);
    void ensureDefaultAccounts(user.id).catch(() => {});

    return session;
  } catch (error) {
    throw new Error(
      getAuthErrorMessage(
        error,
        'Não foi possível entrar na sua conta. Tente novamente.'
      )
    );
  }
}

/**
 * Registra o usuário (`POST /api/auth/register`) e retorna a sessão emitida.
 * A persistência em storage pode ser adiada até a conclusão do cadastro da 1ª empresa.
 */
export async function registerUserAccount(
  payload: UserRegistrationRequestPayload,
  options?: { persistSession?: boolean }
): Promise<AuthSession> {
  const adapter = resolveAuthAdapter();

  try {
    const registered = await adapter.register({
      document: onlyDigits(payload.document),
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      phone: payload.phone ? onlyDigits(payload.phone) : null,
      password: payload.password,
    });

    const session: AuthSession = {
      token: registered.token,
      userId: registered.userId,
      createdAt: registered.createdAt,
      user: {
        id: registered.userId,
        document: onlyDigits(payload.document),
        name: payload.name.trim(),
        email: payload.email.trim().toLowerCase(),
        phone: payload.phone ? onlyDigits(payload.phone) : null,
        createdAt: registered.createdAt,
      },
    };

    if (options?.persistSession !== false) {
      saveAuthSession(session);
    }
    return session;
  } catch (error) {
    throw new Error(
      getAuthErrorMessage(
        error,
        'Não foi possível criar sua conta. Tente novamente.'
      )
    );
  }
}

/**
 * Cadastra a primeira empresa do usuário (`POST /api/users/{userId}/companies` com `primaryCompany: true`)
 * e sincroniza o estado local de empresas para exibição imediata no menu lateral e cabeçalho.
 */
export async function createInitialCompanyForUser(
  userId: string,
  token: string,
  payload: InitialCompanyCreatePayload
): Promise<InitialCompanyResponse> {
  const adapter = resolveAuthAdapter();

  try {
    const company = await adapter.createInitialCompany(userId, token, {
      name: payload.name.trim(),
      fantasyName: payload.fantasyName?.trim() || null,
      businessType: payload.businessType,
      cnpj: payload.cnpj ? onlyDigits(payload.cnpj) : null,
      primaryCompany: true,
    });

    const now = new Date().toISOString();
    syncInitialCompanyLocally({
      id: company.id,
      name: company.name,
      tradeName: company.fantasyName,
      businessType: getBusinessTypeLabel(company.businessType),
      cnpj: company.cnpj,
      email: null,
      isPrimary: true,
      createdAt: now,
      updatedAt: now,
    });

    return company;
  } catch (error) {
    throw new Error(
      getAuthErrorMessage(
        error,
        'Sua conta foi criada, mas não foi possível cadastrar a primeira empresa. Tente novamente.'
      )
    );
  }
}

/**
 * Fluxo sequencial completo de cadastro inicial:
 * 1. `POST /api/auth/register` (pulado se `existingSession` já tiver sido criada em tentativa anterior)
 * 2. `POST /api/users/{userId}/companies` com `primaryCompany: true`
 * 3. Persistência da sessão em storage local e `ensureDefaultAccounts(userId)` em segundo plano
 */
export async function registerWithInitialCompany(
  payload: RegisterWithCompanyPayload,
  options?: {
    existingSession?: AuthSession | null;
    onUserRegistered?: (session: AuthSession) => void;
  }
): Promise<RegisterWithCompanyResult> {
  const session =
    options?.existingSession ??
    (await registerUserAccount(payload.user, { persistSession: false }));

  if (!options?.existingSession) {
    options?.onUserRegistered?.(session);
  }

  const company = await createInitialCompanyForUser(
    session.userId,
    session.token,
    payload.company
  );

  saveAuthSession(session);
  void ensureDefaultAccounts(session.userId).catch(() => {});

  return { session, company };
}
