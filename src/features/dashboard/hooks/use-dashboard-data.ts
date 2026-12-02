import { useQuery } from '@tanstack/react-query';
import {
  fetchCashFlow,
  fetchCompanies,
  fetchOverview,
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