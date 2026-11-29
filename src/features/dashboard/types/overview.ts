export type OverviewScope = 'personal' | 'companies' | 'company';

export type CashFlowPeriod = 3 | 6 | 12;


export interface DashboardFilter {
  scope: OverviewScope;
  /** Só usado quando scope === 'company'. */
  companyId?: string;
}

export interface Company {
  id: string;
  name: string;
  isPrimary: boolean;
}

export interface OverviewSummary {
  balance: number;
  income: number;
  expenses: number;
  receivable: number;
  /** Variação em % contra o mês anterior; null quando não há base de comparação. */
  incomeVariationPct: number | null;
  expensesVariationPct: number | null;
  pendingChargesCount: number;
}

export interface MonthlyCashFlow {
  label: string;
  income: number;
  expense: number;
}

export interface OverviewEntry {
  id: string;
  title: string;
  category: string;
  /** AAAA-MM-DD */
  date: string;
  /** Positivo = receita, negativo = despesa. */
  amount: number;
}

export interface CategoryShare {
  name: string;
  pct: number;
}

export interface DashboardOverview {
  summary: OverviewSummary;
  entries: OverviewEntry[];
  expensesByCategory: CategoryShare[];
}