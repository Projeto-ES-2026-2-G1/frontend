import type { AuthSession, AuthUser } from '../types';
import { clearDpopKeyPair, createDpopProof } from './dpop';

const AUTH_SESSION_STORAGE_KEY = 'simplimei:auth:session:v1';

let memorySession: AuthSession | null = null;
const sessionListeners = new Set<() => void>();

function hasWebStorage(): boolean {
  return (
    typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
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

export function getAuthApiBaseUrl(): string | null {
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
export function buildAuthApiUrl(baseUrl: string, apiPath: string): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;

  if (normalizedBase.endsWith('/api') && normalizedPath.startsWith('/api/')) {
    return `${normalizedBase}${normalizedPath.slice(4)}`;
  }
  return `${normalizedBase}${normalizedPath}`;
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
 * Remove a sessão persistida localmente e limpa o par de chaves DPoP.
 */
export function removeAuthSessionStorage(): void {
  memorySession = null;
  clearDpopKeyPair();

  if (hasWebStorage()) {
    try {
      window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    } catch {
      // Ignora erro de storage.
    }
  }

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
