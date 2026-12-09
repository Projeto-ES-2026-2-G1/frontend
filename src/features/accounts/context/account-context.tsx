import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthUserId } from '@features/auth';
import type {
  AccountContext,
  AccountContextFilter,
  BankAccount,
  BankAccountPayload,
} from '../types';
import {
  createAccount as createAccountRequest,
  deleteAccount as deleteAccountRequest,
  getAccountErrorMessage,
  listAccounts,
  updateAccount as updateAccountRequest,
} from '../service';
import { roundCurrency } from '../validation';

export const ACCOUNTS_QUERY_KEY = ['accounts'] as const;

export interface AccountContextValue {
  accounts: BankAccount[];
  personalAccounts: BankAccount[];
  companyAccounts: BankAccount[];
  totalBalance: number;
  personalBalance: number;
  companyBalance: number;
  getAccountsByContext: (
    context: AccountContextFilter | AccountContext,
    companyId?: string | null
  ) => BankAccount[];
  getAccountById: (id: string | null | undefined) => BankAccount | null;
  isLoading: boolean;
  isMutating: boolean;
  error: string | null;
  reloadAccounts: () => Promise<void>;
  createAccount: (payload: BankAccountPayload) => Promise<BankAccount>;
  updateAccount: (id: string, payload: BankAccountPayload) => Promise<BankAccount>;
  deleteAccount: (id: string) => Promise<void>;
}

const AccountContextStore = createContext<AccountContextValue | null>(null);

export interface AccountProviderProps {
  children: ReactNode;
}

/**
 * Estado global de contas financeiras compartilhado entre Web e Mobile
 * (base para F4.4, F4.5, seletor de conta em #50 e filtro de conta em #56).
 */
export function AccountProvider({ children }: AccountProviderProps) {
  const queryClient = useQueryClient();
  const authUserId = useAuthUserId();
  const resolvedUserId = authUserId ?? undefined;

  const accountsQueryKey = useMemo(
    () => [...ACCOUNTS_QUERY_KEY, authUserId ?? 'anonymous'] as const,
    [authUserId]
  );

  const accountsQuery = useQuery({
    queryKey: accountsQueryKey,
    queryFn: () => listAccounts(resolvedUserId),
    enabled: Boolean(authUserId),
  });

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);

  const personalAccounts = useMemo(
    () => accounts.filter((account) => account.context === 'PERSONAL'),
    [accounts]
  );

  const companyAccounts = useMemo(
    () => accounts.filter((account) => account.context === 'COMPANY'),
    [accounts]
  );

  const totalBalance = useMemo(
    () => roundCurrency(accounts.reduce((sum, account) => sum + account.currentBalance, 0)),
    [accounts]
  );

  const personalBalance = useMemo(
    () =>
      roundCurrency(personalAccounts.reduce((sum, account) => sum + account.currentBalance, 0)),
    [personalAccounts]
  );

  const companyBalance = useMemo(
    () =>
      roundCurrency(companyAccounts.reduce((sum, account) => sum + account.currentBalance, 0)),
    [companyAccounts]
  );

  const getAccountsByContext = useCallback(
    (context: AccountContextFilter | AccountContext, companyId?: string | null): BankAccount[] => {
      if (context === 'todos') {
        return accounts;
      }

      if (context === 'pessoal' || context === 'PERSONAL') {
        return personalAccounts;
      }

      if (companyId) {
        return companyAccounts.filter(
          (account) => account.companyId === companyId || account.companyId === null
        );
      }

      return companyAccounts;
    },
    [accounts, personalAccounts, companyAccounts]
  );

  const getAccountById = useCallback(
    (id: string | null | undefined): BankAccount | null => {
      if (!id) return null;
      return accounts.find((account) => account.id === id) ?? null;
    },
    [accounts]
  );

  const createMutation = useMutation({
    mutationFn: (payload: BankAccountPayload) =>
      createAccountRequest(payload, resolvedUserId),
    onSuccess: async () => {
      const refreshed = await listAccounts(resolvedUserId);
      queryClient.setQueryData(accountsQueryKey, refreshed);
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: BankAccountPayload }) =>
      updateAccountRequest(id, payload, resolvedUserId),
    onSuccess: async () => {
      const refreshed = await listAccounts(resolvedUserId);
      queryClient.setQueryData(accountsQueryKey, refreshed);
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAccountRequest(id, resolvedUserId),
    onSuccess: async () => {
      const refreshed = await listAccounts(resolvedUserId);
      queryClient.setQueryData(accountsQueryKey, refreshed);
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const reloadAccounts = useCallback(async () => {
    if (!authUserId) return;
    await queryClient.invalidateQueries({ queryKey: accountsQueryKey });
  }, [accountsQueryKey, authUserId, queryClient]);

  const createAccount = useCallback(
    (payload: BankAccountPayload) => createMutation.mutateAsync(payload),
    [createMutation]
  );

  const updateAccount = useCallback(
    (id: string, payload: BankAccountPayload) => updateMutation.mutateAsync({ id, payload }),
    [updateMutation]
  );

  const deleteAccount = useCallback(
    (id: string) => deleteMutation.mutateAsync(id),
    [deleteMutation]
  );

  const isMutating =
    createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

  const error = accountsQuery.error ? getAccountErrorMessage(accountsQuery.error) : null;

  const value = useMemo<AccountContextValue>(
    () => ({
      accounts,
      personalAccounts,
      companyAccounts,
      totalBalance,
      personalBalance,
      companyBalance,
      getAccountsByContext,
      getAccountById,
      isLoading: accountsQuery.isLoading,
      isMutating,
      error,
      reloadAccounts,
      createAccount,
      updateAccount,
      deleteAccount,
    }),
    [
      accounts,
      personalAccounts,
      companyAccounts,
      totalBalance,
      personalBalance,
      companyBalance,
      getAccountsByContext,
      getAccountById,
      accountsQuery.isLoading,
      isMutating,
      error,
      reloadAccounts,
      createAccount,
      updateAccount,
      deleteAccount,
    ]
  );

  return <AccountContextStore.Provider value={value}>{children}</AccountContextStore.Provider>;
}

/**
 * Hook global para acessar e gerenciar as contas financeiras do usuário.
 */
export function useAccounts(): AccountContextValue {
  const context = useContext(AccountContextStore);
  if (!context) {
    throw new Error('useAccounts deve ser utilizado dentro de um AccountProvider.');
  }
  return context;
}
