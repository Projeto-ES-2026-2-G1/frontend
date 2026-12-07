import { useQuery } from '@tanstack/react-query';
import { useAuthUserId } from '@features/auth';
import {
  fetchCashFlow,
  fetchCompanies,
  fetchOverview,
  fetchWebDashboardMetrics,
  type WebDashboardQueryParams,
} from '../service/dashboard.service';
import type { CashFlowPeriod, DashboardFilter } from '../types/overview';

export function useCompanies() {
  return useQuery({ queryKey: ['companies'], queryFn: fetchCompanies });
}

export function useOverview(filter: DashboardFilter) {
  return useQuery({
    queryKey: ['dashboard', 'overview', filter.scope, filter.companyId ?? null],
    queryFn: () => fetchOverview(filter),
  });
}

export function useCashFlow(filter: DashboardFilter, months: CashFlowPeriod) {
  return useQuery({
    queryKey: [
      'dashboard',
      'cash-flow',
      filter.scope,
      filter.companyId ?? null,
      months,
    ],
    queryFn: () => fetchCashFlow(filter, months),
  });
}

/**
 * Métricas reais ou em mock do Dashboard Web, reativas à sessão autenticada e filtros selecionados.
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
