import { useSyncExternalStore } from 'react';
import {
  getAuthUserId,
  isLogggedIn,
  subscribeAuthSession,
} from '../service/auth-session';

const getServerNull = () => null;
const getServerFalse = () => false;

/** Hook reativo para o `userId` autenticado da sessão atual. */
export function useAuthUserId(): string | null {
  return useSyncExternalStore(
    subscribeAuthSession,
    getAuthUserId,
    getServerNull
  );
}

/** Hook reativo para o estado de autenticação (evita mismatch em build estático). */
export function useIsLoggedIn(): boolean {
  return useSyncExternalStore(
    subscribeAuthSession,
    isLogggedIn,
    getServerFalse
  );
}
