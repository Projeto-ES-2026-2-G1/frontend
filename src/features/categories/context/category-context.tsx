import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthUserId } from '@features/auth';
import { ALL_STANDARD_CATEGORY_KEYS, buildStandardCategoryKey } from '../constants';
import {
  createCategory as createCategoryRequest,
  deleteCategory as deleteCategoryRequest,
  getCategoryErrorMessage,
  getCategoryPreferencesService,
  listCategories,
  updateCategory as updateCategoryRequest,
} from '../service';
import type {
  Category,
  CategoryFilterCriteria,
  CategoryPayload,
  CategoryPreferences,
} from '../types';
import { filterCategories, sortCategories } from '../validation';

export const CATEGORIES_QUERY_KEY = ['categories'] as const;
export const CATEGORY_PREFERENCES_QUERY_KEY = ['categories', 'preferences'] as const;

export interface CategoryContextValue {
  /** Todas as categorias (padrão + personalizadas) com `isActive` já refletindo o checklist inicial. */
  categories: Category[];
  /** Apenas categorias padrão do sistema (Empresa + Pessoal). */
  standardCategories: Category[];
  /** Apenas categorias personalizadas do usuário. */
  customCategories: Category[];
  /** Categorias visíveis nos seletores de lançamento (#50) e filtro (#56): padrão ativas + personalizadas. */
  visibleCategories: Category[];
  /** Chaves estáveis (`standardKey`) das categorias padrão atualmente ativas. */
  activeStandardKeys: string[];
  /** Indica se o usuário já concluiu/pulou o checklist inicial (Página 3). */
  hasCompletedInitialSelection: boolean;
  isLoading: boolean;
  isMutating: boolean;
  error: string | null;
  /** Utilitário pronto para #50 e #56 filtrarem categorias ativas por contexto e tipo. */
  getSelectableCategories: (criteria?: Omit<CategoryFilterCriteria, 'onlyActive'>) => Category[];
  reloadCategories: () => Promise<void>;
  createCategory: (payload: CategoryPayload) => Promise<Category>;
  updateCategory: (id: string, payload: CategoryPayload) => Promise<Category>;
  deleteCategory: (category: Category) => Promise<void>;
  saveInitialSelection: (
    activeStandardKeys: string[],
    options?: { completedOnboarding?: boolean }
  ) => Promise<CategoryPreferences>;
  toggleStandardCategoryActive: (category: Category) => Promise<CategoryPreferences>;
  completeInitialSelection: () => Promise<CategoryPreferences>;
}

const CategoryContext = createContext<CategoryContextValue | null>(null);

export interface CategoryProviderProps {
  children: ReactNode;
}

/**
 * Estado global de categorias padrão, personalizadas e preferências do checklist inicial
 * compartilhado entre Web e Mobile (base para F4.6, F4.7, F5.1, F5.2, F5.5 e F5.6).
 */
export function CategoryProvider({ children }: CategoryProviderProps) {
  const queryClient = useQueryClient();
  const authUserId = useAuthUserId();
  const resolvedUserId = authUserId ?? undefined;

  const categoriesQueryKey = useMemo(
    () => [...CATEGORIES_QUERY_KEY, authUserId ?? 'anonymous'] as const,
    [authUserId]
  );

  const preferencesQueryKey = useMemo(
    () => [...CATEGORY_PREFERENCES_QUERY_KEY, authUserId ?? 'anonymous'] as const,
    [authUserId]
  );

  const categoriesQuery = useQuery({
    queryKey: categoriesQueryKey,
    queryFn: () => listCategories({ userId: resolvedUserId }),
    enabled: Boolean(authUserId),
  });

  const preferencesQuery = useQuery({
    queryKey: preferencesQueryKey,
    queryFn: () => getCategoryPreferencesService().getPreferences(resolvedUserId),
    enabled: Boolean(authUserId),
  });

  const activeStandardKeys = useMemo(
    () => preferencesQuery.data?.activeStandardKeys ?? [...ALL_STANDARD_CATEGORY_KEYS],
    [preferencesQuery.data]
  );

  const hasCompletedInitialSelection = Boolean(
    preferencesQuery.data?.hasCompletedInitialSelection
  );

  const activeStandardKeySet = useMemo(
    () => new Set(activeStandardKeys),
    [activeStandardKeys]
  );

  const categories = useMemo<Category[]>(() => {
    const raw = categoriesQuery.data ?? [];
    return sortCategories(
      raw.map((category) => {
        if (category.origin === 'CUSTOM') {
          return { ...category, isActive: true };
        }
        const key =
          category.standardKey ?? buildStandardCategoryKey(category.context, category.name);
        return {
          ...category,
          standardKey: key,
          isActive: activeStandardKeySet.has(key),
        };
      })
    );
  }, [categoriesQuery.data, activeStandardKeySet]);

  const standardCategories = useMemo(
    () => categories.filter((category) => category.origin === 'STANDARD'),
    [categories]
  );

  const customCategories = useMemo(
    () => categories.filter((category) => category.origin === 'CUSTOM'),
    [categories]
  );

  const visibleCategories = useMemo(
    () => categories.filter((category) => category.isActive),
    [categories]
  );

  const getSelectableCategories = useCallback(
    (criteria?: Omit<CategoryFilterCriteria, 'onlyActive'>) =>
      filterCategories(categories, { ...criteria, onlyActive: true }),
    [categories]
  );

  const createMutation = useMutation({
    mutationFn: (payload: CategoryPayload) =>
      createCategoryRequest(payload, { userId: resolvedUserId }),
    onSuccess: async () => {
      const refreshed = await listCategories({ userId: resolvedUserId });
      queryClient.setQueryData(categoriesQueryKey, refreshed);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CategoryPayload }) =>
      updateCategoryRequest(id, payload, { userId: resolvedUserId }),
    onSuccess: async () => {
      const refreshed = await listCategories({ userId: resolvedUserId });
      queryClient.setQueryData(categoriesQueryKey, refreshed);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (category: Category) =>
      deleteCategoryRequest(category, { userId: resolvedUserId }),
    onSuccess: async () => {
      const refreshed = await listCategories({ userId: resolvedUserId });
      queryClient.setQueryData(categoriesQueryKey, refreshed);
    },
  });

  const savePreferencesMutation = useMutation({
    mutationFn: ({
      keys,
      completedOnboarding,
    }: {
      keys: string[];
      completedOnboarding?: boolean;
    }) =>
      getCategoryPreferencesService().savePreferences(keys, {
        completedOnboarding,
        userId: resolvedUserId,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(preferencesQueryKey, updated);
    },
  });

  const reloadCategories = useCallback(async () => {
    if (!authUserId) return;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: categoriesQueryKey }),
      queryClient.invalidateQueries({ queryKey: preferencesQueryKey }),
    ]);
  }, [authUserId, categoriesQueryKey, preferencesQueryKey, queryClient]);

  const createCategory = useCallback(
    (payload: CategoryPayload) => createMutation.mutateAsync(payload),
    [createMutation]
  );

  const updateCategory = useCallback(
    (id: string, payload: CategoryPayload) => updateMutation.mutateAsync({ id, payload }),
    [updateMutation]
  );

  const deleteCategory = useCallback(
    (category: Category) => deleteMutation.mutateAsync(category),
    [deleteMutation]
  );

  const saveInitialSelection = useCallback(
    (keys: string[], options?: { completedOnboarding?: boolean }) =>
      savePreferencesMutation.mutateAsync({
        keys,
        completedOnboarding: options?.completedOnboarding ?? true,
      }),
    [savePreferencesMutation]
  );

  const toggleStandardCategoryActive = useCallback(
    (category: Category) => {
      const key =
        category.standardKey ?? buildStandardCategoryKey(category.context, category.name);
      const nextKeys = activeStandardKeySet.has(key)
        ? activeStandardKeys.filter((item) => item !== key)
        : [...activeStandardKeys, key];

      return savePreferencesMutation.mutateAsync({
        keys: nextKeys,
        completedOnboarding: hasCompletedInitialSelection,
      });
    },
    [
      activeStandardKeySet,
      activeStandardKeys,
      hasCompletedInitialSelection,
      savePreferencesMutation,
    ]
  );

  const completeInitialSelection = useCallback(
    () =>
      savePreferencesMutation.mutateAsync({
        keys: activeStandardKeys,
        completedOnboarding: true,
      }),
    [activeStandardKeys, savePreferencesMutation]
  );

  const isMutating =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending ||
    savePreferencesMutation.isPending;

  const queryError = categoriesQuery.error ?? preferencesQuery.error;
  const error = queryError ? getCategoryErrorMessage(queryError) : null;

  const value = useMemo<CategoryContextValue>(
    () => ({
      categories,
      standardCategories,
      customCategories,
      visibleCategories,
      activeStandardKeys,
      hasCompletedInitialSelection,
      isLoading: categoriesQuery.isLoading || preferencesQuery.isLoading,
      isMutating,
      error,
      getSelectableCategories,
      reloadCategories,
      createCategory,
      updateCategory,
      deleteCategory,
      saveInitialSelection,
      toggleStandardCategoryActive,
      completeInitialSelection,
    }),
    [
      categories,
      standardCategories,
      customCategories,
      visibleCategories,
      activeStandardKeys,
      hasCompletedInitialSelection,
      categoriesQuery.isLoading,
      preferencesQuery.isLoading,
      isMutating,
      error,
      getSelectableCategories,
      reloadCategories,
      createCategory,
      updateCategory,
      deleteCategory,
      saveInitialSelection,
      toggleStandardCategoryActive,
      completeInitialSelection,
    ]
  );

  return <CategoryContext.Provider value={value}>{children}</CategoryContext.Provider>;
}

/**
 * Hook global para acessar categorias padrão, personalizadas e preferências do checklist inicial.
 */
export function useCategories(): CategoryContextValue {
  const context = useContext(CategoryContext);
  if (!context) {
    throw new Error('useCategories deve ser utilizado dentro de um CategoryProvider.');
  }
  return context;
}
