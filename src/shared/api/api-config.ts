export type ApiMode = 'mock' | 'real';

export type AuthHeaderProvider = (
  method: string,
  url: string
) => Promise<Record<string, string> | null>;

let authHeaderProvider: AuthHeaderProvider | null = null;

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
 * Branch `demo-ready`: opera exclusivamente em modo local/mock (100% front-end),
 * ignorando qualquer variável `EXPO_PUBLIC_API_URL` para evitar chamadas HTTP externas.
 */
export function getApiBaseUrl(): string | null {
  return null;
}

/**
 * Indica o modo ativo de dados da aplicação (`mock` na branch `demo-ready`).
 */
export function getApiMode(): ApiMode {
  return 'mock';
}

/**
 * Indica se a camada de serviços deve operar sobre fixtures/persistência local.
 */
export function isMockApiMode(): boolean {
  return true;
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
