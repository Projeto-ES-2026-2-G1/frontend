import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const STORAGE_KEY_PREFIX = 'simplimei:';
const nativeStorageCache = new Map<string, string>();
let hydrationPromise: Promise<void> | null = null;

function hasWebLocalStorage(): boolean {
  return (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    typeof window.localStorage !== 'undefined'
  );
}

/**
 * Normaliza chaves para o formato aceito pelo `expo-secure-store` (`[a-zA-Z0-9._-]`).
 */
function toSecureStoreKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, '.');
}

/**
 * Hidrata em memória todas as chaves `simplimei:*` persistidas no `AsyncStorage` (Android/iOS)
 * durante a inicialização do app, permitindo leituras síncronas nos serviços compartilhados.
 */
export async function hydrateAppStorage(): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  if (hydrationPromise) {
    return hydrationPromise;
  }

  hydrationPromise = (async () => {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const appKeys = allKeys.filter((key) => key.startsWith(STORAGE_KEY_PREFIX));
      if (appKeys.length === 0) {
        return;
      }

      const entries = await AsyncStorage.multiGet(appKeys);
      for (const [key, value] of entries) {
        if (typeof value === 'string') {
          nativeStorageCache.set(key, value);
        }
      }
    } catch {
      // Mantém funcionamento em memória caso o AsyncStorage falhe.
    }
  })();

  return hydrationPromise;
}

/**
 * Lê um item do armazenamento local (`localStorage` na Web ou cache hidratado do `AsyncStorage` no Mobile).
 */
export function getAppStorageItem(key: string): string | null {
  if (hasWebLocalStorage()) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return nativeStorageCache.get(key) ?? null;
    }
  }

  return nativeStorageCache.get(key) ?? null;
}

/**
 * Persiste um item no armazenamento local (`localStorage` na Web ou `AsyncStorage` + cache em memória no Mobile).
 */
export function setAppStorageItem(key: string, value: string): void {
  nativeStorageCache.set(key, value);

  if (hasWebLocalStorage()) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignora erro de quota/privacidade mantendo estado em memória.
    }
    return;
  }

  if (Platform.OS !== 'web') {
    void AsyncStorage.setItem(key, value).catch(() => {
      // Ignora erro de persistência mantendo estado em memória.
    });
  }
}

/**
 * Remove um item do armazenamento local (`localStorage` na Web ou `AsyncStorage` no Mobile).
 */
export function removeAppStorageItem(key: string): void {
  nativeStorageCache.delete(key);

  if (hasWebLocalStorage()) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignora erro de storage.
    }
    return;
  }

  if (Platform.OS !== 'web') {
    void AsyncStorage.removeItem(key).catch(() => {
      // Ignora erro de storage.
    });
  }
}

/**
 * Lê um dado sensível (`localStorage` na Web ou `expo-secure-store` no Mobile).
 */
export async function getSecureStorageItem(key: string): Promise<string | null> {
  if (hasWebLocalStorage()) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  if (Platform.OS === 'web') {
    return null;
  }

  try {
    return await SecureStore.getItemAsync(toSecureStoreKey(key));
  } catch {
    return null;
  }
}

/**
 * Lê um dado sensível de forma síncrona quando suportado pela plataforma.
 */
export function getSecureStorageItemSync(key: string): string | null {
  if (hasWebLocalStorage()) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  if (Platform.OS === 'web') {
    return null;
  }

  try {
    return SecureStore.getItem(toSecureStoreKey(key));
  } catch {
    return null;
  }
}

/**
 * Persiste um dado sensível (`localStorage` na Web ou `expo-secure-store` no Mobile).
 */
export async function setSecureStorageItem(
  key: string,
  value: string
): Promise<void> {
  if (hasWebLocalStorage()) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignora erro de storage.
    }
    return;
  }

  if (Platform.OS === 'web') {
    return;
  }

  try {
    await SecureStore.setItemAsync(toSecureStoreKey(key), value);
  } catch {
    // Ignora erro de storage seguro.
  }
}

/**
 * Remove um dado sensível (`localStorage` na Web ou `expo-secure-store` no Mobile).
 */
export async function removeSecureStorageItem(key: string): Promise<void> {
  if (hasWebLocalStorage()) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignora erro de storage.
    }
    return;
  }

  if (Platform.OS === 'web') {
    return;
  }

  try {
    await SecureStore.deleteItemAsync(toSecureStoreKey(key));
  } catch {
    // Ignora erro de storage seguro.
  }
}
