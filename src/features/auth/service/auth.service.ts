// Sessão provisória, equivalente ao `sessionStorage('logado')` do site original.
// TODO: quando a API de autenticação existir, trocar por um token real,
// persistido (SecureStore) e validado pelo backend em todas as telas.
import { queryClient } from '@shared/api';

let authenticated = false;
let sessionId = 0;

/**
 * Marks the current session as active (site's `sessionStorage.setItem('logado', '1')`).
 */
export function loggIn(): void {
  authenticated = true;
  sessionId += 1;
}

/**
 * Ends the current session (site's `sessionStorage.removeItem('logado')`).
 */
export function loggOut(): void {
  authenticated = false;
  // Os dados em cache pertencem à sessão que acabou.
  sessionId += 1;
  queryClient.clear();
}

/**
 * Indicates whether there is an active session (site's `sessionStorage.getItem('logado') === '1'`).
 */
export function isLoggedIn(): boolean {
  return authenticated;
}

/** Muda a cada login e a cada logout. Serve para descartar dados provisórios da sessão anterior. */
export function getSessionId(): number {
  return sessionId;
}