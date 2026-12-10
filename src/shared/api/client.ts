import axios, {
  AxiosHeaders,
  isAxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
} from 'axios';
import { type Type } from 'arktype';
import {
  buildApiUrl,
  getApiBaseUrl,
  getAuthHeaderProvider,
  getUnauthorizedHandler,
} from './api-config';
import { validateResponse } from './validate-response';

export interface ApiRequestConfig extends AxiosRequestConfig {
  /** Ignora a injeção automática de cabeçalhos `Authorization` e `DPoP`. */
  skipAuth?: boolean;
}

function isAbsoluteUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function resolveRequestUrl(config: AxiosRequestConfig): string {
  const rawUrl = config.url ?? '';
  if (isAbsoluteUrl(rawUrl)) {
    return rawUrl;
  }

  const configuredBaseUrl = config.baseURL?.trim() || getApiBaseUrl();
  if (!configuredBaseUrl) {
    return rawUrl;
  }

  if (!rawUrl) {
    return configuredBaseUrl;
  }

  return buildApiUrl(configuredBaseUrl, rawUrl);
}

// eslint-disable-next-line import/no-named-as-default-member
export const apiClient: AxiosInstance = axios.create({
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  const apiConfig = config as ApiRequestConfig;
  const rawUrl = config.url ?? '';

  if (rawUrl && !isAbsoluteUrl(rawUrl)) {
    const baseUrl = config.baseURL?.trim() || getApiBaseUrl();
    if (baseUrl) {
      config.url = buildApiUrl(baseUrl, rawUrl);
      config.baseURL = undefined;
    }
  }

  if (apiConfig.skipAuth) {
    return config;
  }

  const headers = AxiosHeaders.from(config.headers);
  const hasAuthorization = Boolean(headers.get('Authorization'));
  const hasDpop = Boolean(headers.get('DPoP'));

  if (!hasAuthorization && !hasDpop) {
    const authProvider = getAuthHeaderProvider();
    const targetUrl = resolveRequestUrl(config);
    if (authProvider && targetUrl) {
      const authHeaders = await authProvider(
        (config.method ?? 'GET').toUpperCase(),
        targetUrl
      );
      if (authHeaders) {
        for (const [key, value] of Object.entries(authHeaders)) {
          headers.set(key, value);
        }
      }
    }
  }

  config.headers = headers;
  return config;
});

function isPublicAuthPath(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const pathname = isAbsoluteUrl(url) ? new URL(url).pathname : url.split('?')[0];
    return (
      pathname.endsWith('/api/auth/login') ||
      pathname.endsWith('/api/auth/register') ||
      pathname.endsWith('/api/auth/forgot-password') ||
      pathname.endsWith('/api/auth/reset-password')
    );
  } catch {
    return false;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (isAxiosError(error) && error.response?.status === 401) {
      const apiConfig = error.config as ApiRequestConfig | undefined;
      if (!apiConfig?.skipAuth && !isPublicAuthPath(apiConfig?.url)) {
        getUnauthorizedHandler()?.();
      }
    }
    return Promise.reject(error);
  }
);

/**
 * Performs an Axios request and validates the resulting data against an ArkType schema.
 */
export async function requestValidated<T>(
  schema: Type<T>,
  config: ApiRequestConfig
): Promise<T> {
  const response = await apiClient.request<unknown>(config);
  return validateResponse(schema, response.data);
}

/**
 * GET request with ArkType response validation.
 */
export async function getValidated<T>(
  url: string,
  schema: Type<T>,
  config?: ApiRequestConfig
): Promise<T> {
  return requestValidated(schema, { ...config, url, method: 'GET' });
}

/**
 * POST request with ArkType response validation.
 */
export async function postValidated<T>(
  url: string,
  data: unknown,
  schema: Type<T>,
  config?: ApiRequestConfig
): Promise<T> {
  return requestValidated(schema, { ...config, url, data, method: 'POST' });
}

/**
 * PUT request with ArkType response validation.
 */
export async function putValidated<T>(
  url: string,
  data: unknown,
  schema: Type<T>,
  config?: ApiRequestConfig
): Promise<T> {
  return requestValidated(schema, { ...config, url, data, method: 'PUT' });
}

/**
 * DELETE request with optional `ApiRequestConfig`.
 */
export async function deleteValidated(
  url: string,
  config?: ApiRequestConfig
): Promise<void> {
  await apiClient.request({ ...config, url, method: 'DELETE' });
}
