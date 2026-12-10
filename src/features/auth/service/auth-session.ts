import { Platform } from 'react-native';
import {
  buildApiUrl,
  getApiBaseUrl,
  registerAuthHeaderProvider,
} from '@shared/api/api-config';
import {
  getSecureStorageItem,
  getSecureStorageItemSync,
  removeSecureStorageItem,
  setSecureStorageItem,
} from '@shared/storage';
import type { AuthSession, AuthUser } from '../types';
import { clearDpopKeyPair, createDpopProof } from './dpop';

const AUTH_SESSION_STORAGE_KEY = 'simplimei:auth:session:v1';

let memorySession: AuthSession | null = null;
let sessionHydrated = Platform.OS === 'web';
let sessionHydrationPromise: Promise<AuthSession | null> | null = null;
const sessionListeners = new Set<() => void>();

function hasWebStorage(): boolean {
  return (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    typeof window.localStorage !== 'undefined'
  );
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
 * Hidrata a sessão autenticada persistida no `expo-secure-store` (Android/iOS)
 * ou `localStorage` (Web) na inicialização do app.
 */
export async function hydrateAuthSession(): Promise<AuthSession | null> {
  if (hasWebStorage()) {
    sessionHydrated = true;
    return getAuthSession();
  }

  if (sessionHydrated) {
    return memorySession;
  }

  if (sessionHydrationPromise) {
    return sessionHydrationPromise;
  }

  sessionHydrationPromise = (async () => {
    const raw = await getSecureStorageItem(AUTH_SESSION_STORAGE_KEY);
    const stored = parseStoredSession(raw);
    sessionHydrated = true;
    if (!memorySession && stored) {
      memorySession = stored;
      notifySessionListeners();
    }
    return memorySession;
  })();

  return sessionHydrationPromise;
}

export function getAuthApiBaseUrl(): string | null {
  return getApiBaseUrl();
}

/**
 * Resolve a URL completa para endpoints `/api/...` evitando duplicação
 * caso `EXPO_PUBLIC_API_URL` já termine em `/api`.
 */
export function buildAuthApiUrl(baseUrl: string, apiPath: string): string {
  return buildApiUrl(baseUrl, apiPath);
}

/**
 * Lê a sessão autenticada persistida (`localStorage` na Web, `expo-secure-store` no Mobile).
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

  if (!sessionHydrated && !memorySession) {
    const syncStored = parseStoredSession(
      getSecureStorageItemSync(AUTH_SESSION_STORAGE_KEY)
    );
    if (syncStored) {
      memorySession = syncStored;
    }
    sessionHydrated = true;
  }

  return memorySession;
}

/**
 * Persiste token, `userId` e dados básicos do usuário no storage seguro da plataforma.
 */
export function saveAuthSession(session: AuthSession): void {
  memorySession = session;
  sessionHydrated = true;

  void setSecureStorageItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
  notifySessionListeners();
}

/**
 * Remove a sessão persistida localmente e limpa o par de chaves DPoP.
 */
export function removeAuthSessionStorage(): void {
  memorySession = null;
  sessionHydrated = true;
  clearDpopKeyPair();

  void removeSecureStorageItem(AUTH_SESSION_STORAGE_KEY);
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
 * Indica se há uma sessão autenticada ativa (com token persistido).
 */
export function isLoggedIn(): boolean {
  return Boolean(getAuthSession()?.token);
}

/**
 * Monta headers `Authorization: DPoP <token>` e `DPoP` para requisições autenticadas.
 */
export async function buildAuthHeaders(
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

registerAuthHeaderProvider(async (method, url) => {
  const token = getAuthToken();
  if (!token) {
    return null;
  }
  return buildAuthHeaders(method, url, token);
});
