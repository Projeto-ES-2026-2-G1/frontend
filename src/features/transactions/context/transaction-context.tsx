import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ACCOUNTS_QUERY_KEY } from '@features/accounts/context';
import { useAuthUserId } from '@features/auth';
import {
  createTransaction as createTransactionRequest,
  deleteTransaction as deleteTransactionRequest,
  getTransactionErrorMessage,
  listTransactions,
  updateTransaction as updateTransactionRequest,
} from '../service';
import type { FinancialTransaction, TransactionPayload } from '../types';

export const TRANSACTIONS_QUERY_KEY = ['transactions'] as const;

export interface TransactionContextValue {
  transactions: FinancialTransaction[];
  isLoading: boolean;
  isMutating: boolean;
  error: string | null;
  reloadTransactions: () => Promise<void>;
  createTransaction: (
    payload: TransactionPayload
  ) => Promise<FinancialTransaction>;
  updateTransaction: (
    existing: FinancialTransaction,
    payload: TransactionPayload
  ) => Promise<FinancialTransaction>;
  deleteTransaction: (transaction: FinancialTransaction) => Promise<void>;
}

const TransactionContextStore = createContext<TransactionContextValue | null>(
  null
);

export interface TransactionProviderProps {
  children: ReactNode;
}

/**
 * Estado global de lançamentos financeiros (receitas e despesas)
 * compartilhado entre Web e Mobile.
 */
export function TransactionProvider({ children }: TransactionProviderProps) {
  const queryClient = useQueryClient();
  const authUserId = useAuthUserId();
  const resolvedUserId = authUserId ?? undefined;

  const transactionsQueryKey = useMemo(
    () => [...TRANSACTIONS_QUERY_KEY, authUserId ?? 'anonymous'] as const,
    [authUserId]
  );

  const transactionsQuery = useQuery({
    queryKey: transactionsQueryKey,
    queryFn: () => listTransactions(resolvedUserId),
    enabled: Boolean(authUserId),
  });

  const invalidateRelatedQueries = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: transactionsQueryKey }),
      queryClient.invalidateQueries({ queryKey: ACCOUNTS_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    ]);
  }, [queryClient, transactionsQueryKey]);

  const createMutation = useMutation({
    mutationFn: (payload: TransactionPayload) =>
      createTransactionRequest(payload, resolvedUserId),
    onSuccess: async () => {
      await invalidateRelatedQueries();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      existing,
      payload,
    }: {
      existing: FinancialTransaction;
      payload: TransactionPayload;
    }) => updateTransactionRequest(existing, payload, resolvedUserId),
    onSuccess: async () => {
      await invalidateRelatedQueries();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (transaction: FinancialTransaction) =>
      deleteTransactionRequest(transaction, resolvedUserId),
    onSuccess: async () => {
      await invalidateRelatedQueries();
    },
  });

  const reloadTransactions = useCallback(async () => {
    if (!authUserId) return;
    await queryClient.invalidateQueries({ queryKey: transactionsQueryKey });
  }, [authUserId, queryClient, transactionsQueryKey]);

  const createTransaction = useCallback(
    (payload: TransactionPayload) => createMutation.mutateAsync(payload),
    [createMutation]
  );

  const updateTransaction = useCallback(
    (existing: FinancialTransaction, payload: TransactionPayload) =>
      updateMutation.mutateAsync({ existing, payload }),
    [updateMutation]
  );

  const deleteTransaction = useCallback(
    (transaction: FinancialTransaction) =>
      deleteMutation.mutateAsync(transaction),
    [deleteMutation]
  );

  const transactions = useMemo(
    () => transactionsQuery.data ?? [],
    [transactionsQuery.data]
  );

  const isMutating =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending;

  const error = transactionsQuery.error
    ? getTransactionErrorMessage(transactionsQuery.error)
    : null;

  const value = useMemo<TransactionContextValue>(
    () => ({
      transactions,
      isLoading: transactionsQuery.isLoading,
      isMutating,
      error,
      reloadTransactions,
      createTransaction,
      updateTransaction,
      deleteTransaction,
    }),
    [
      transactions,
      transactionsQuery.isLoading,
      isMutating,
      error,
      reloadTransactions,
      createTransaction,
      updateTransaction,
      deleteTransaction,
    ]
  );

  return (
    <TransactionContextStore.Provider value={value}>
      {children}
    </TransactionContextStore.Provider>
  );
}

/**
 * Hook global para acessar e manipular receitas e despesas do usuário autenticado.
 */
export function useTransactions(): TransactionContextValue {
  const context = useContext(TransactionContextStore);
  if (!context) {
    throw new Error(
      'useTransactions deve ser utilizado dentro de um TransactionProvider.'
    );
  }
  return context;
}
