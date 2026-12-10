import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthUserId } from '@features/auth';
import type { Company, CompanyPayload } from '../types';
import {
  createCompany as createCompanyRequest,
  getCompanyErrorMessage,
  listCompanies,
  readStoredActiveCompanyId,
  setPrimaryCompany as setPrimaryCompanyRequest,
  updateCompany as updateCompanyRequest,
  writeStoredActiveCompanyId,
} from '../service';

export const COMPANIES_QUERY_KEY = ['companies'] as const;

export interface CompanyContextValue {
  companies: Company[];
  activeCompany: Company | null;
  primaryCompany: Company | null;
  activeCompanyId: string | null;
  setActiveCompanyId: (companyId: string) => void;
  isLoading: boolean;
  isMutating: boolean;
  error: string | null;
  reloadCompanies: () => Promise<void>;
  createCompany: (payload: CompanyPayload) => Promise<Company>;
  updateCompany: (id: string, payload: CompanyPayload) => Promise<Company>;
  setPrimaryCompany: (id: string) => Promise<Company[]>;
}

const CompanyContext = createContext<CompanyContextValue | null>(null);

export interface CompanyProviderProps {
  children: ReactNode;
}

/**
 * Estado global de empresas e empresa ativa compartilhado entre Web e Mobile.
 */
export function CompanyProvider({ children }: CompanyProviderProps) {
  const queryClient = useQueryClient();
  const authUserId = useAuthUserId();
  const resolvedUserId = authUserId ?? undefined;
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(() =>
    readStoredActiveCompanyId()
  );

  const companiesQueryKey = useMemo(
    () => [...COMPANIES_QUERY_KEY, authUserId ?? 'anonymous'] as const,
    [authUserId]
  );

  const companiesQuery = useQuery({
    queryKey: companiesQueryKey,
    queryFn: () => listCompanies(resolvedUserId),
    enabled: Boolean(authUserId),
  });

  const companies = useMemo(() => companiesQuery.data ?? [], [companiesQuery.data]);

  const primaryCompany = useMemo(
    () => companies.find((company) => company.isPrimary) ?? companies[0] ?? null,
    [companies]
  );

  const activeCompany = useMemo(() => {
    if (companies.length === 0) return null;
    if (selectedCompanyId) {
      const selected = companies.find((company) => company.id === selectedCompanyId);
      if (selected) return selected;
    }
    return primaryCompany ?? companies[0] ?? null;
  }, [companies, primaryCompany, selectedCompanyId]);

  const activeCompanyId = activeCompany?.id ?? null;

  useEffect(() => {
    if (activeCompanyId) {
      writeStoredActiveCompanyId(activeCompanyId);
    }
  }, [activeCompanyId]);

  const setActiveCompanyId = useCallback((companyId: string) => {
    setSelectedCompanyId(companyId);
    writeStoredActiveCompanyId(companyId);
  }, []);

  const createMutation = useMutation({
    mutationFn: (payload: CompanyPayload) =>
      createCompanyRequest(payload, resolvedUserId),
    onSuccess: async (created) => {
      const refreshed = await listCompanies(resolvedUserId);
      queryClient.setQueryData(companiesQueryKey, refreshed);
      if (refreshed.length === 1 || created.isPrimary) {
        setActiveCompanyId(created.id);
      }
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CompanyPayload }) =>
      updateCompanyRequest(id, payload, resolvedUserId),
    onSuccess: async () => {
      const refreshed = await listCompanies(resolvedUserId);
      queryClient.setQueryData(companiesQueryKey, refreshed);
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const setPrimaryMutation = useMutation({
    mutationFn: (id: string) => {
      const existing = companies.find((company) => company.id === id);
      return setPrimaryCompanyRequest(id, existing, resolvedUserId);
    },
    onSuccess: async (updatedCompanies) => {
      queryClient.setQueryData(companiesQueryKey, updatedCompanies);
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const reloadCompanies = useCallback(async () => {
    if (!authUserId) return;
    await queryClient.invalidateQueries({ queryKey: companiesQueryKey });
  }, [authUserId, companiesQueryKey, queryClient]);

  const createCompany = useCallback(
    (payload: CompanyPayload) => createMutation.mutateAsync(payload),
    [createMutation]
  );

  const updateCompany = useCallback(
    (id: string, payload: CompanyPayload) => updateMutation.mutateAsync({ id, payload }),
    [updateMutation]
  );

  const setPrimaryCompany = useCallback(
    (id: string) => setPrimaryMutation.mutateAsync(id),
    [setPrimaryMutation]
  );

  const isMutating =
    createMutation.isPending || updateMutation.isPending || setPrimaryMutation.isPending;

  const error = companiesQuery.error ? getCompanyErrorMessage(companiesQuery.error) : null;

  const value = useMemo<CompanyContextValue>(
    () => ({
      companies,
      activeCompany,
      primaryCompany,
      activeCompanyId,
      setActiveCompanyId,
      isLoading: companiesQuery.isLoading,
      isMutating,
      error,
      reloadCompanies,
      createCompany,
      updateCompany,
      setPrimaryCompany,
    }),
    [
      companies,
      activeCompany,
      primaryCompany,
      activeCompanyId,
      setActiveCompanyId,
      companiesQuery.isLoading,
      isMutating,
      error,
      reloadCompanies,
      createCompany,
      updateCompany,
      setPrimaryCompany,
    ]
  );

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

/**
 * Hook global para acessar a lista de empresas, a empresa principal e a empresa ativa.
 */
export function useCompanies(): CompanyContextValue {
  const context = useContext(CompanyContext);
  if (!context) {
    throw new Error('useCompanies deve ser utilizado dentro de um CompanyProvider.');
  }
  return context;
}
