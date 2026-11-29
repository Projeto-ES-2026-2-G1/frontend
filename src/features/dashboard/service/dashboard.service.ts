import type {
  Company,
  DashboardFilter,
  DashboardOverview,
  MonthlyCashFlow,
} from '../types/overview';

const MONTH_LABELS = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

function lastMonths(count: number, from = new Date()): string[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(from.getFullYear(), from.getMonth() - (count - 1 - i), 1);
    return MONTH_LABELS[d.getMonth()];
  });
}

/** Meses do período, com receitas e despesas zeradas. */
export function createEmptyCashFlow(months: number): MonthlyCashFlow[] {
  return lastMonths(months).map((label) => ({ label, income: 0, expense: 0 }));
}

/** Estado "sem movimentações": zeros e listas vazias. */
export function createEmptyOverview(): DashboardOverview {
  return {
    summary: {
      balance: 0,
      income: 0,
      expenses: 0,
      receivable: 0,
      incomeVariationPct: null,
      expensesVariationPct: null,
      pendingChargesCount: 0,
    },
    entries: [],
    expensesByCategory: [],
  };
}

// TODO: trocar pela chamada à API que lista as empresas do usuário.
export async function fetchCompanies(): Promise<Company[]> {
  return [];
}

// TODO: trocar pela chamada à API do resumo, enviando o filtro
// (`filter.scope` e `filter.companyId`).
export async function fetchOverview(filter: DashboardFilter): Promise<DashboardOverview> {
  void filter;
  return createEmptyOverview();
}

export async function fetchCashFlow(
  filter: DashboardFilter,
  months: number,
): Promise<MonthlyCashFlow[]> {
  void filter;
  return createEmptyCashFlow(months);
}