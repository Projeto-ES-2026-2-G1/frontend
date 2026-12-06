import Storage from 'expo-sqlite/kv-store';
import { getAuthUserId } from '../../auth/service/auth-session';

// Uma falha de gravação deve manter o formulário aberto para nova tentativa.
export const allowMemoryFallback = false;

function scoped(key: string) {
  return key + ':' + encodeURIComponent(getAuthUserId() ?? 'default');
}

export const categoryStorage = {
  getItem: (key: string) => Storage.getItemSync(scoped(key)),
  setItem: (key: string, value: string) => Storage.setItemSync(scoped(key), value),
};
