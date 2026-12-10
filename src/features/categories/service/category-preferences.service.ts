import { DEMO_USER_ID } from '@shared/api';
import { ALL_STANDARD_CATEGORY_KEYS } from '../constants';
import type { CategoryPreferences, CategoryPreferencesService } from '../types';

const PREFERENCES_STORAGE_KEY_PREFIX = 'simplimei:category-preferences:v1';

const memoryPreferencesByKey = new Map<string, CategoryPreferences>();

function hasWebStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function buildStorageKey(userId?: string): string {
  const normalized = userId?.trim();
  return normalized
    ? `${PREFERENCES_STORAGE_KEY_PREFIX}:${normalized}`
    : `${PREFERENCES_STORAGE_KEY_PREFIX}:default`;
}

function createDefaultPreferences(userId?: string): CategoryPreferences {
  const isDemoUser = userId?.trim() === DEMO_USER_ID;
  return {
    activeStandardKeys: [...ALL_STANDARD_CATEGORY_KEYS],
    hasCompletedInitialSelection: isDemoUser,
    updatedAt: new Date().toISOString(),
  };
}

function normalizePreferences(raw: unknown): CategoryPreferences {
  if (!raw || typeof raw !== 'object') {
    return createDefaultPreferences();
  }

  const record = raw as Record<string, unknown>;
  const rawKeys = Array.isArray(record.activeStandardKeys)
    ? record.activeStandardKeys.filter((item): item is string => typeof item === 'string')
    : [...ALL_STANDARD_CATEGORY_KEYS];

  const uniqueValidKeys = Array.from(new Set(rawKeys));

  return {
    activeStandardKeys: uniqueValidKeys,
    hasCompletedInitialSelection: Boolean(record.hasCompletedInitialSelection),
    updatedAt:
      typeof record.updatedAt === 'string' && record.updatedAt.trim().length > 0
        ? record.updatedAt
        : new Date().toISOString(),
  };
}

function readLocalPreferences(userId?: string): CategoryPreferences {
  const storageKey = buildStorageKey(userId);

  if (!hasWebStorage()) {
    const existing = memoryPreferencesByKey.get(storageKey);
    if (existing) {
      return { ...existing, activeStandardKeys: [...existing.activeStandardKeys] };
    }
    const defaults = createDefaultPreferences(userId);
    memoryPreferencesByKey.set(storageKey, defaults);
    return { ...defaults, activeStandardKeys: [...defaults.activeStandardKeys] };
  }

  try {
    const stored = window.localStorage.getItem(storageKey);
    if (!stored) {
      const defaults = createDefaultPreferences(userId);
      memoryPreferencesByKey.set(storageKey, defaults);
      return { ...defaults, activeStandardKeys: [...defaults.activeStandardKeys] };
    }

    const parsed: unknown = JSON.parse(stored);
    const normalized = normalizePreferences(parsed);
    memoryPreferencesByKey.set(storageKey, normalized);
    return normalized;
  } catch {
    const fallback = memoryPreferencesByKey.get(storageKey) ?? createDefaultPreferences(userId);
    return { ...fallback, activeStandardKeys: [...fallback.activeStandardKeys] };
  }
}

function writeLocalPreferences(
  preferences: CategoryPreferences,
  userId?: string
): CategoryPreferences {
  const storageKey = buildStorageKey(userId);
  const snapshot: CategoryPreferences = {
    activeStandardKeys: Array.from(new Set(preferences.activeStandardKeys)),
    hasCompletedInitialSelection: preferences.hasCompletedInitialSelection,
    updatedAt: preferences.updatedAt,
  };

  memoryPreferencesByKey.set(storageKey, snapshot);

  if (hasWebStorage()) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(snapshot));
    } catch {
      // Ignora erro de quota/privacidade mantendo estado em memória.
    }
  }

  return snapshot;
}

/**
 * Implementação cliente da persistência do checklist inicial de categorias padrão (Página 3).
 * Implementa `CategoryPreferencesService` para permitir substituição transparente por API futura.
 */
export const localCategoryPreferencesService: CategoryPreferencesService = {
  async getPreferences(userId?: string): Promise<CategoryPreferences> {
    return readLocalPreferences(userId);
  },

  async savePreferences(
    activeStandardKeys: string[],
    options?: { completedOnboarding?: boolean; userId?: string }
  ): Promise<CategoryPreferences> {
    const current = readLocalPreferences(options?.userId);
    const next: CategoryPreferences = {
      activeStandardKeys: Array.from(new Set(activeStandardKeys)),
      hasCompletedInitialSelection:
        options?.completedOnboarding ?? current.hasCompletedInitialSelection,
      updatedAt: new Date().toISOString(),
    };

    return writeLocalPreferences(next, options?.userId);
  },

  async resetPreferences(userId?: string): Promise<CategoryPreferences> {
    const defaults = createDefaultPreferences();
    return writeLocalPreferences(defaults, userId);
  },
};

let activePreferencesService: CategoryPreferencesService = localCategoryPreferencesService;

/**
 * Permite substituir a estratégia de persistência das preferências de categorias padrão
 * (ex.: quando um endpoint de preferências no back-end estiver disponível).
 */
export function setCategoryPreferencesService(service: CategoryPreferencesService): void {
  activePreferencesService = service;
}

export function getCategoryPreferencesService(): CategoryPreferencesService {
  return activePreferencesService;
}
