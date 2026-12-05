import { isAxiosError } from 'axios';
import { apiClient } from '@shared/api';

export type PasswordRecoveryRequest = {
  email: string;
};

export type PasswordResetRequest = {
  token: string;
  newPassword: string;
};

export type PasswordRecoveryResult = {
  message: string;
};

export interface PasswordRecoveryAdapter {
  requestPasswordRecovery(
    data: PasswordRecoveryRequest
  ): Promise<PasswordRecoveryResult>;

  resetPassword(
    data: PasswordResetRequest
  ): Promise<PasswordRecoveryResult>;
}

function getApiBaseUrl(): string | null {
  const raw = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, '');
}

function extractApiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: unknown; error?: unknown }
      | undefined;

    if (typeof data?.message === 'string' && data.message.trim()) {
      return data.message.trim();
    }

    if (typeof data?.error === 'string' && data.error.trim()) {
      return data.error.trim();
    }

    if (error.response?.status === 400 || error.response?.status === 422) {
      return 'Verifique os dados informados e tente novamente.';
    }

    if (error.response?.status === 404 || error.response?.status === 410) {
      return 'Link ou código de recuperação inválido ou expirado.';
    }

    if (error.code === 'ECONNABORTED' || !error.response) {
      return 'Não foi possível conectar ao servidor. Tente novamente em instantes.';
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }

  return fallback;
}

function createHttpAdapter(baseUrl: string): PasswordRecoveryAdapter {
  return {
    async requestPasswordRecovery(
      data: PasswordRecoveryRequest
    ): Promise<PasswordRecoveryResult> {
      try {
        const response = await apiClient.post<{ message?: string }>(
          `${baseUrl}/auth/forgot-password`,
          { email: data.email }
        );
        return {
          message:
            response.data?.message?.trim() ||
            'Instruções de recuperação enviadas para o seu e-mail.',
        };
      } catch (error) {
        throw new Error(
          extractApiErrorMessage(
            error,
            'Não foi possível enviar as instruções de recuperação.'
          )
        );
      }
    },

    async resetPassword(
      data: PasswordResetRequest
    ): Promise<PasswordRecoveryResult> {
      try {
        const response = await apiClient.post<{ message?: string }>(
          `${baseUrl}/auth/reset-password`,
          {
            token: data.token,
            newPassword: data.newPassword,
          }
        );
        return {
          message:
            response.data?.message?.trim() ||
            'Sua senha foi redefinida com sucesso.',
        };
      } catch (error) {
        throw new Error(
          extractApiErrorMessage(
            error,
            'Não foi possível redefinir sua senha. Solicite um novo link.'
          )
        );
      }
    },
  };
}

let adapter: PasswordRecoveryAdapter | null = null;

function resolveAdapter(): PasswordRecoveryAdapter | null {
  if (adapter) return adapter;
  const baseUrl = getApiBaseUrl();
  return baseUrl ? createHttpAdapter(baseUrl) : null;
}

/**
 * Configura a implementação que realizará as requisições HTTP.
 *
 * A mesma implementação poderá ser utilizada pelo Mobile e Web.
 */
export function configurePasswordRecoveryAdapter(
  implementation: PasswordRecoveryAdapter
): void {
  adapter = implementation;
}

/**
 * Remove a implementação configurada.
 */
export function clearPasswordRecoveryAdapter(): void {
  adapter = null;
}

/**
 * Solicita o envio das instruções de recuperação.
 */
export async function requestPasswordRecovery(
  email: string
): Promise<PasswordRecoveryResult> {
  const activeAdapter = resolveAdapter();
  if (!activeAdapter) {
    throw new Error(
      'O serviço de recuperação de senha ainda não está configurado.'
    );
  }

  return activeAdapter.requestPasswordRecovery({
    email: email.trim().toLowerCase(),
  });
}

/**
 * Solicita a redefinição da senha utilizando o token recebido.
 */
export async function resetPassword(
  token: string,
  newPassword: string
): Promise<PasswordRecoveryResult> {
  const activeAdapter = resolveAdapter();
  if (!activeAdapter) {
    throw new Error(
      'O serviço de redefinição de senha ainda não está configurado.'
    );
  }

  return activeAdapter.resetPassword({
    token: token.trim(),
    newPassword,
  });
}
