import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ACCOUNTS_QUERY_KEY, useAccounts } from '@features/accounts/context';
import { useAuthUserId } from '@features/auth';
import {
  createTransaction as createTransactionRequest,
  createTransfer as createTransferRequest,
  deleteTransaction as deleteTransactionRequest,
  deleteTransfer as deleteTransferRequest,
  getTransactionErrorMessage,
  listTransactions,
  listTransfers,
  updateTransaction as updateTransactionRequest,
} from '../service';
import type {
  AccountTransfer,
  FinancialTransaction,
  TransactionPayload,
  TransferPayload,
} from '../types';

export const TRANSACTIONS_QUERY_KEY = ['transactions'] as const;
export const TRANSFERS_QUERY_KEY = ['transfers'] as const;

export interface TransactionContextValue {
  transactions: FinancialTransaction[];
  transfers: AccountTransfer[];
  isLoading: boolean;
  isLoadingTransfers: boolean;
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
  createTransfer: (payload: TransferPayload) => Promise<AccountTransfer>;
  deleteTransfer: (transfer: AccountTransfer) => Promise<void>;
}

const TransactionContextStore = createContext<TransactionContextValue | null>(
  null
);

export interface TransactionProviderProps {
  children: ReactNode;
}

/**
 * Estado global de lançamentos financeiros (receitas, despesas e transferências)
 * compartilhado entre Web e Mobile.
 */
export function TransactionProvider({ children }: TransactionProviderProps) {
  const queryClient = useQueryClient();
  const authUserId = useAuthUserId();
  const { accounts } = useAccounts();
  const resolvedUserId = authUserId ?? undefined;

  const transactionsQueryKey = useMemo(
    () => [...TRANSACTIONS_QUERY_KEY, authUserId ?? 'anonymous'] as const,
    [authUserId]
  );

  const transfersQueryKey = useMemo(
    () => [...TRANSFERS_QUERY_KEY, authUserId ?? 'anonymous'] as const,
    [authUserId]
  );

  const transactionsQuery = useQuery({
    queryKey: transactionsQueryKey,
    queryFn: () => listTransactions(resolvedUserId),
    enabled: Boolean(authUserId),
  });

  const transfersQuery = useQuery({
    queryKey: transfersQueryKey,
    queryFn: () => listTransfers(resolvedUserId),
    enabled: Boolean(authUserId),
  });

  const invalidateRelatedQueries = useCallback(async (includeTransfers = true) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: transactionsQueryKey }),
      includeTransfers && queryClient.invalidateQueries({ queryKey: transfersQueryKey }),
      queryClient.invalidateQueries({ queryKey: ACCOUNTS_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    ]);
  }, [queryClient, transactionsQueryKey, transfersQueryKey]);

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
    onSuccess: async (updated, { existing }) => {
      queryClient.setQueryData<FinancialTransaction[]>(transactionsQueryKey, previous =>
        previous?.map(item => item.id === existing.id && item.type === existing.type ? updated : item)
      );
      await invalidateRelatedQueries(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (transaction: FinancialTransaction) =>
      deleteTransactionRequest(transaction, resolvedUserId),
    onSuccess: async (_, deleted) => {
      queryClient.setQueryData<FinancialTransaction[]>(transactionsQueryKey, previous =>
        previous?.filter(item => item.id !== deleted.id || item.type !== deleted.type)
      );
      await invalidateRelatedQueries(false);
    },
  });

  const createTransferMutation = useMutation({
    mutationFn: (payload: TransferPayload) =>
      createTransferRequest(payload, accounts, resolvedUserId),
    onSuccess: async () => {
      await invalidateRelatedQueries();
    },
  });

  const deleteTransferMutation = useMutation({
    mutationFn: (transfer: AccountTransfer) =>
      deleteTransferRequest(transfer, resolvedUserId),
    onSuccess: async () => {
      await invalidateRelatedQueries();
    },
  });

  const reloadTransactions = useCallback(async () => {
    if (!authUserId) return;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: transactionsQueryKey }),
      queryClient.invalidateQueries({ queryKey: transfersQueryKey }),
    ]);
  }, [authUserId, queryClient, transactionsQueryKey, transfersQueryKey]);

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

  const createTransfer = useCallback(
    (payload: TransferPayload) => createTransferMutation.mutateAsync(payload),
    [createTransferMutation]
  );

  const deleteTransfer = useCallback(
    (transfer: AccountTransfer) => deleteTransferMutation.mutateAsync(transfer),
    [deleteTransferMutation]
  );

  const transactions = useMemo(
    () => transactionsQuery.data ?? [],
    [transactionsQuery.data]
  );

  const transfers = useMemo(
    () => transfersQuery.data ?? [],
    [transfersQuery.data]
  );

  const isMutating =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending ||
    createTransferMutation.isPending ||
    deleteTransferMutation.isPending;

  const error = transactionsQuery.error
    ? getTransactionErrorMessage(transactionsQuery.error)
    : null;

  const value = useMemo<TransactionContextValue>(
    () => ({
      transactions,
      transfers,
      isLoading: transactionsQuery.isLoading,
      isLoadingTransfers: transfersQuery.isLoading,
      isMutating,
      error,
      reloadTransactions,
      createTransaction,
      updateTransaction,
      deleteTransaction,
      createTransfer,
      deleteTransfer,
    }),
    [
      transactions,
      transfers,
      transactionsQuery.isLoading,
      transfersQuery.isLoading,
      isMutating,
      error,
      reloadTransactions,
      createTransaction,
      updateTransaction,
      deleteTransaction,
      createTransfer,
      deleteTransfer,
    ]
  );

  return (
    <TransactionContextStore.Provider value={value}>
      {children}
    </TransactionContextStore.Provider>
  );
}

/**
 * Hook global para acessar e manipular receitas, despesas e transferências do usuário autenticado.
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
