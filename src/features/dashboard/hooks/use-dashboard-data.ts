import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAccounts } from '@features/accounts/context';
import { useAuthUserId } from '@features/auth';
import { useTransactions } from '@features/transactions/context';
import {
  buildMobileCashFlow,
  buildMobileDashboardOverview,
  fetchWebDashboardMetrics,
  type WebDashboardQueryParams,
} from '../service/dashboard.service';
import type {
  CashFlowPeriod,
  DashboardFilter,
  DashboardOverview,
  MonthlyCashFlow,
} from '../types/overview';

/**
 * Métricas reais ou em mock do Dashboard Web (`GET /api/users/{userId}/dashboard`),
 * reativas à sessão autenticada e filtros selecionados.
 */
export function useWebDashboardMetrics(params: WebDashboardQueryParams) {
  const authUserId = useAuthUserId();

  return useQuery({
    queryKey: [
      'dashboard',
      'web',
      authUserId ?? 'anonymous',
      params.startDate ?? null,
      params.endDate ?? null,
      params.context ?? null,
      params.type ?? null,
      params.category ?? null,
      params.bankAccountId ?? null,
    ],
    queryFn: () => fetchWebDashboardMetrics(params, authUserId ?? undefined),
    enabled: Boolean(authUserId),
  });
}

export interface MobileDashboardData {
  overview: DashboardOverview;
  cashFlow: MonthlyCashFlow[];
  isLoading: boolean;
}

/**
 * Consolida os dados do Dashboard Mobile a partir dos contextos compartilhados
 * de contas e lançamentos (mais métricas da API como fallback), evitando colisão
 * de query keys e refletindo alterações imediatamente.
 */
export function useMobileDashboardData(
  filter: DashboardFilter,
  period: CashFlowPeriod
): MobileDashboardData {
  const { accounts, isLoading: accountsLoading } = useAccounts();
  const { transactions, isLoading: transactionsLoading } = useTransactions();

  const apiContext = filter.scope === 'personal' ? 'PERSONAL' : 'COMPANY';
  const metricsQuery = useWebDashboardMetrics({ context: apiContext });

  const overview = useMemo(
    () =>
      buildMobileDashboardOverview(
        accounts,
        transactions,
        filter,
        metricsQuery.data
      ),
    [accounts, filter, metricsQuery.data, transactions]
  );

  const cashFlow = useMemo(
    () => buildMobileCashFlow(accounts, transactions, filter, period),
    [accounts, filter, period, transactions]
  );

  return {
    overview,
    cashFlow,
    isLoading: accountsLoading || transactionsLoading || metricsQuery.isLoading,
  };
}
