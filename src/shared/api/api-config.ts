export type ApiMode = 'mock' | 'real';

export type AuthHeaderProvider = (
  method: string,
  url: string
) => Promise<Record<string, string> | null>;

export type UnauthorizedHandler = () => void;

let authHeaderProvider: AuthHeaderProvider | null = null;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/**
 * Registra o provedor de cabeçalhos de autenticação (Bearer/DPoP) usado pelo cliente HTTP.
 */
export function registerAuthHeaderProvider(
  provider: AuthHeaderProvider | null
): void {
  authHeaderProvider = provider;
}

/**
 * Retorna o provedor de cabeçalhos autenticados registrado pela camada de sessão.
 */
export function getAuthHeaderProvider(): AuthHeaderProvider | null {
  return authHeaderProvider;
}

/**
 * Registra o callback invocado quando uma rota protegida responde com HTTP 401.
 */
export function registerUnauthorizedHandler(
  handler: UnauthorizedHandler | null
): void {
  unauthorizedHandler = handler;
}

/**
 * Retorna o handler global para respostas HTTP 401 em rotas autenticadas.
 */
export function getUnauthorizedHandler(): UnauthorizedHandler | null {
  return unauthorizedHandler;
}

/**
 * Retorna a URL base da API quando configurada e o modo `mock` não está ativo.
 *
 * Aceita o valor especial `same-origin` para resolver dinamicamente para
 * `window.location.origin` na Web (ideal quando frontend e `/api` compartilham
 * o mesmo domínio atrás de um Ingress/reverse proxy).
 */
export function getApiBaseUrl(): string | null {
  const mode = process.env.EXPO_PUBLIC_API_MODE?.trim().toLowerCase();
  if (mode === 'mock') return null;

  const raw = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (!raw) return null;

  if (raw.toLowerCase() === 'same-origin') {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return window.location.origin.replace(/\/+$/, '');
    }
    return null;
  }

  return raw.replace(/\/+$/, '');
}

/**
 * Indica o modo ativo de dados da aplicação (`mock` ou `real`).
 */
export function getApiMode(): ApiMode {
  return getApiBaseUrl() ? 'real' : 'mock';
}

/**
 * Indica se a camada de serviços deve operar sobre fixtures/persistência local.
 */
export function isMockApiMode(): boolean {
  return getApiMode() === 'mock';
}

/**
 * Resolve uma URL completa para endpoints `/api/...` evitando duplicação de prefixo `/api`.
 */
export function buildApiUrl(baseUrl: string, apiPath: string): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;

  if (normalizedBase.endsWith('/api') && normalizedPath.startsWith('/api/')) {
    return `${normalizedBase}${normalizedPath.slice(4)}`;
  }

  return `${normalizedBase}${normalizedPath}`;
}
