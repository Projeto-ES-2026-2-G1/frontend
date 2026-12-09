import {
  apiDashboardDtoSchema,
  getValidated,
  isMockApiMode,
  parseApiNumeric,
} from '@shared/api';
import type { ApiContext, ApiDashboardDto, ApiTransactionType } from '@shared/types';
import { listAccounts } from '@features/accounts/service';
import type { BankAccount } from '@features/accounts/types';
import { roundCurrency } from '@features/accounts/validation';
import { getAuthToken, getAuthUserId } from '@features/auth/service/auth-session';
import { readLocalTransactions } from '@features/transactions/service/transaction-storage';
import { readLocalTransfers } from '@features/transactions/service/transfer-storage';
import type { FinancialTransaction } from '@features/transactions/types';
import {
  getCurrentMonthRange,
  getPreviousMonthRange,
  getTodayIsoDate,
} from '@features/transactions/validation';
import type {
  CashFlowPeriod,
  CategoryShare,
  DashboardFilter,
  DashboardOverview,
  MonthlyCashFlow,
  OverviewEntry,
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

function formatYearMonthLabel(yearMonth: string): string {
  const parts = yearMonth.split('-');
  const monthNum = Number(parts[1]);
  if (Number.isFinite(monthNum) && monthNum >= 1 && monthNum <= 12) {
    return MONTH_LABELS[monthNum - 1];
  }
  return yearMonth;
}

function lastYearMonths(count: number, endIsoDate: string): string[] {
  const [yearStr, monthStr] = endIsoDate.split('-');
  const year = Number(yearStr) || new Date().getFullYear();
  const monthIndex = (Number(monthStr) || new Date().getMonth() + 1) - 1;

  return Array.from({ length: count }, (_, idx) => {
    const d = new Date(year, monthIndex - (count - 1 - idx), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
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

function computeVariationPct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return roundCurrency(((current - previous) / previous) * 100);
}

/**
 * Filtra contas e lançamentos conforme o escopo selecionado no dashboard mobile.
 */
export function filterMobileDashboardData(
  accounts: BankAccount[],
  transactions: FinancialTransaction[],
  filter: DashboardFilter
): {
  scopedAccounts: BankAccount[];
  scopedTransactions: FinancialTransaction[];
} {
  if (filter.scope === 'personal') {
    return {
      scopedAccounts: accounts.filter((acc) => acc.context === 'PERSONAL'),
      scopedTransactions: transactions.filter((tx) => tx.context === 'PERSONAL'),
    };
  }

  const companyAccounts = accounts.filter((acc) => acc.context === 'COMPANY');
  const companyTransactions = transactions.filter((tx) => tx.context === 'COMPANY');

  if (filter.scope === 'company' && filter.companyId) {
    const matchingAccounts = companyAccounts.filter(
      (acc) => acc.companyId === filter.companyId || acc.companyId === null
    );
    const allowedAccountIds = new Set(matchingAccounts.map((acc) => acc.id));
    const matchingTransactions = companyTransactions.filter(
      (tx) => !tx.bankAccountId || allowedAccountIds.has(tx.bankAccountId)
    );
    return {
      scopedAccounts: matchingAccounts,
      scopedTransactions: matchingTransactions,
    };
  }

  return {
    scopedAccounts: companyAccounts,
    scopedTransactions: companyTransactions,
  };
}

/**
 * Constrói o resumo do dashboard mobile a partir de contas, lançamentos e métricas da API.
 */
export function buildMobileDashboardOverview(
  accounts: BankAccount[],
  transactions: FinancialTransaction[],
  filter: DashboardFilter,
  metrics?: WebDashboardMetrics
): DashboardOverview {
  const { scopedAccounts, scopedTransactions } = filterMobileDashboardData(
    accounts,
    transactions,
    filter
  );

  const currentRange = getCurrentMonthRange();
  const previousRange = getPreviousMonthRange();

  let currentIncome = 0;
  let currentExpenses = 0;
  let previousIncome = 0;
  let previousExpenses = 0;
  const categoryExpenseTotals = new Map<string, number>();

  for (const tx of scopedTransactions) {
    if (tx.date >= currentRange.startDate && tx.date <= currentRange.endDate) {
      if (tx.type === 'INCOME') {
        currentIncome += tx.amount;
      } else {
        currentExpenses += tx.amount;
        const key = tx.category.trim() || 'Outros';
        categoryExpenseTotals.set(
          key,
          roundCurrency((categoryExpenseTotals.get(key) ?? 0) + tx.amount)
        );
      }
    } else if (
      tx.date >= previousRange.startDate &&
      tx.date <= previousRange.endDate
    ) {
      if (tx.type === 'INCOME') {
        previousIncome += tx.amount;
      } else {
        previousExpenses += tx.amount;
      }
    }
  }

  const localBalance = roundCurrency(
    scopedAccounts.reduce((sum, acc) => sum + acc.currentBalance, 0)
  );
  const useMetricsFallback = filter.scope !== 'company' && Boolean(metrics);
  const balance =
    scopedAccounts.length > 0 || !useMetricsFallback || !metrics
      ? localBalance
      : filter.scope === 'personal'
        ? metrics.balances.personal
        : metrics.balances.company;

  const income =
    scopedTransactions.length > 0 || !useMetricsFallback || !metrics
      ? roundCurrency(currentIncome)
      : metrics.summary.income;

  const expenses =
    scopedTransactions.length > 0 || !useMetricsFallback || !metrics
      ? roundCurrency(currentExpenses)
      : metrics.summary.expense;

  const entries: OverviewEntry[] = [...scopedTransactions]
    .sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return (b.updatedAt ?? b.createdAt ?? '').localeCompare(
        a.updatedAt ?? a.createdAt ?? ''
      );
    })
    .slice(0, 15)
    .map((tx) => ({
      id: tx.id,
      title: tx.description,
      category: tx.category,
      date: tx.date,
      amount: tx.type === 'EXPENSE' ? -tx.amount : tx.amount,
    }));

  const totalCategoryExpenses = Array.from(categoryExpenseTotals.values()).reduce(
    (sum, value) => sum + value,
    0
  );

  const expensesByCategory: CategoryShare[] =
    totalCategoryExpenses > 0
      ? Array.from(categoryExpenseTotals.entries())
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
          .map(([name, total]) => ({
            name,
            pct: Math.max(1, Math.round((total / totalCategoryExpenses) * 100)),
          }))
      : [];

  return {
    summary: {
      balance,
      income,
      expenses,
      receivable: 0,
      incomeVariationPct: computeVariationPct(currentIncome, previousIncome),
      expensesVariationPct: computeVariationPct(currentExpenses, previousExpenses),
      pendingChargesCount: 0,
    },
    entries,
    expensesByCategory,
  };
}

/**
 * Constrói o gráfico mensal de receitas e despesas (3, 6 ou 12 meses) para o mobile.
 */
export function buildMobileCashFlow(
  accounts: BankAccount[],
  transactions: FinancialTransaction[],
  filter: DashboardFilter,
  months: CashFlowPeriod
): MonthlyCashFlow[] {
  const { scopedTransactions } = filterMobileDashboardData(
    accounts,
    transactions,
    filter
  );

  const monthsWindow = lastYearMonths(months, getTodayIsoDate());
  const buckets = new Map<string, { income: number; expense: number }>(
    monthsWindow.map((ym) => [ym, { income: 0, expense: 0 }])
  );

  for (const tx of scopedTransactions) {
    const ym = tx.date.slice(0, 7);
    const bucket = buckets.get(ym);
    if (!bucket) continue;
    if (tx.type === 'INCOME') {
      bucket.income = roundCurrency(bucket.income + tx.amount);
    } else {
      bucket.expense = roundCurrency(bucket.expense + tx.amount);
    }
  }

  return monthsWindow.map((ym) => {
    const bucket = buckets.get(ym) ?? { income: 0, expense: 0 };
    return {
      label: formatYearMonthLabel(ym),
      income: bucket.income,
      expense: bucket.expense,
    };
  });
}

export interface WebDashboardQueryParams {
  startDate?: string;
  endDate?: string;
  context?: ApiContext;
  type?: ApiTransactionType;
  category?: string;
  bankAccountId?: string | null;
}

export interface WebDashboardCategoryItem {
  type: ApiTransactionType;
  context: ApiContext;
  category: string;
  total: number;
}

export interface WebDashboardMonthlyFlowItem {
  month: string;
  label: string;
  income: number;
  expense: number;
}

export interface WebDashboardRecentItem {
  id: string;
  type: ApiTransactionType;
  date: string;
  description: string;
  category: string;
  context: ApiContext;
  amount: number;
  bankAccountId: string;
}

export interface WebDashboardMetrics {
  period: { startDate: string; endDate: string };
  balances: { company: number; personal: number; total: number };
  summary: { income: number; expense: number; result: number };
  withdrawals: { total: number; count: number };
  categories: WebDashboardCategoryItem[];
  cashFlow: WebDashboardMonthlyFlowItem[];
  recentTransactions: WebDashboardRecentItem[];
}

function mapApiDashboardDto(dto: ApiDashboardDto): WebDashboardMetrics {
  return {
    period: {
      startDate: dto.period.startDate,
      endDate: dto.period.endDate,
    },
    balances: {
      company: parseApiNumeric(dto.balances.company),
      personal: parseApiNumeric(dto.balances.personal),
      total: parseApiNumeric(dto.balances.total),
    },
    summary: {
      income: parseApiNumeric(dto.summary.income),
      expense: parseApiNumeric(dto.summary.expense),
      result: parseApiNumeric(dto.summary.result),
    },
    withdrawals: {
      total: parseApiNumeric(dto.withdrawals.total),
      count: Math.max(0, Math.trunc(parseApiNumeric(dto.withdrawals.count))),
    },
    categories: dto.categories.map((item) => ({
      type: item.type,
      context: item.context,
      category: item.category,
      total: parseApiNumeric(item.total),
    })),
    cashFlow: dto.cashFlow.map((item) => ({
      month: item.month,
      label: formatYearMonthLabel(item.month),
      income: parseApiNumeric(item.income),
      expense: parseApiNumeric(item.expense),
    })),
    recentTransactions: dto.recentTransactions.map((item) => ({
      id: item.id,
      type: item.type,
      date: item.date,
      description: item.description,
      category: item.category,
      context: item.context,
      amount: parseApiNumeric(item.amount),
      bankAccountId: item.bankAccountId,
    })),
  };
}

/**
 * Busca métricas consolidadas do Dashboard Web (`GET /api/users/{userId}/dashboard`) no modo real
 * ou calcula localmente a partir de contas e lançamentos no modo mock.
 */
export async function fetchWebDashboardMetrics(
  params: WebDashboardQueryParams = {},
  explicitUserId?: string
): Promise<WebDashboardMetrics> {
  if (!isMockApiMode()) {
    const userId =
      explicitUserId?.trim() ||
      getAuthUserId() ||
      process.env.EXPO_PUBLIC_USER_ID?.trim() ||
      '';
    const token = getAuthToken();

    if (!userId || !token) {
      throw new Error('Sessão expirada ou não autenticada. Faça login novamente.');
    }

    const searchParams = new URLSearchParams();
    if (params.startDate) searchParams.set('startDate', params.startDate);
    if (params.endDate) searchParams.set('endDate', params.endDate);
    if (params.context) searchParams.set('context', params.context);
    if (params.type) searchParams.set('type', params.type);
    if (params.category?.trim()) searchParams.set('category', params.category.trim());
    if (params.bankAccountId) searchParams.set('bankAccountId', params.bankAccountId);

    const qs = searchParams.toString();
    const path = qs
      ? `/api/users/${userId}/dashboard?${qs}`
      : `/api/users/${userId}/dashboard`;

    const dto = await getValidated(path, apiDashboardDtoSchema);
    return mapApiDashboardDto(dto);
  }

  const defaultMonth = getCurrentMonthRange();
  const period = {
    startDate: params.startDate ?? defaultMonth.startDate,
    endDate: params.endDate ?? defaultMonth.endDate,
  };

  const [accounts, allTransactions, allTransfers] = await Promise.all([
    listAccounts(explicitUserId),
    Promise.resolve(readLocalTransactions()),
    Promise.resolve(readLocalTransfers()),
  ]);

  const accountContextMap = new Map(accounts.map((acc) => [acc.id, acc.context]));

  let companyBalance = 0;
  let personalBalance = 0;
  for (const account of accounts) {
    if (params.context && account.context !== params.context) continue;
    if (params.bankAccountId && account.id !== params.bankAccountId) continue;

    if (account.context === 'COMPANY') {
      companyBalance += account.currentBalance;
    } else {
      personalBalance += account.currentBalance;
    }
  }

  const normalizedCategory = params.category?.trim().toLowerCase() ?? '';
  const baseFiltered = allTransactions.filter((tx) => {
    if (params.context && tx.context !== params.context) return false;
    if (params.type && tx.type !== params.type) return false;
    if (params.bankAccountId && tx.bankAccountId !== params.bankAccountId) return false;
    if (
      normalizedCategory &&
      tx.category.trim().toLowerCase() !== normalizedCategory
    ) {
      return false;
    }
    return true;
  });

  const periodFiltered = baseFiltered.filter(
    (tx) => tx.date >= period.startDate && tx.date <= period.endDate
  );

  let incomeTotal = 0;
  let expenseTotal = 0;
  let withdrawalsTotal = 0;
  let withdrawalsCount = 0;

  const categoryTotalsMap = new Map<string, WebDashboardCategoryItem>();

  for (const tx of periodFiltered) {
    if (tx.type === 'INCOME') {
      incomeTotal += tx.amount;
    } else {
      expenseTotal += tx.amount;
    }

    const accountContext = accountContextMap.get(tx.bankAccountId);
    if (
      tx.type === 'EXPENSE' &&
      tx.context === 'PERSONAL' &&
      accountContext === 'COMPANY'
    ) {
      withdrawalsTotal += tx.amount;
      withdrawalsCount += 1;
    }

    const categoryKey = `${tx.type}|${tx.context}|${tx.category.trim().toLowerCase()}`;
    const existingGroup = categoryTotalsMap.get(categoryKey);
    if (existingGroup) {
      existingGroup.total = roundCurrency(existingGroup.total + tx.amount);
    } else {
      categoryTotalsMap.set(categoryKey, {
        type: tx.type,
        context: tx.context,
        category: tx.category,
        total: roundCurrency(tx.amount),
      });
    }
  }

  const categories = Array.from(categoryTotalsMap.values()).sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    return a.category.localeCompare(b.category, 'pt-BR', { sensitivity: 'base' });
  });

  const monthsWindow = lastYearMonths(6, period.endDate);
  const monthlyMap = new Map<string, { income: number; expense: number }>(
    monthsWindow.map((ym) => [ym, { income: 0, expense: 0 }])
  );

  for (const tx of baseFiltered) {
    const ym = tx.date.slice(0, 7);
    const bucket = monthlyMap.get(ym);
    if (!bucket) continue;
    if (tx.type === 'INCOME') {
      bucket.income = roundCurrency(bucket.income + tx.amount);
    } else {
      bucket.expense = roundCurrency(bucket.expense + tx.amount);
    }
  }

  if (params.context !== 'PERSONAL' && (!params.type || params.type === 'EXPENSE')) {
    for (const transfer of allTransfers) {
      if (transfer.direction !== 'COMPANY_TO_PERSONAL') continue;
      if (transfer.date < period.startDate || transfer.date > period.endDate) continue;
      if (
        params.bankAccountId &&
        transfer.sourceAccountId !== params.bankAccountId &&
        transfer.destinationAccountId !== params.bankAccountId
      ) {
        continue;
      }
      withdrawalsTotal += transfer.amount;
      withdrawalsCount += 1;
    }
  }

  const cashFlow: WebDashboardMonthlyFlowItem[] = monthsWindow.map((ym) => {
    const bucket = monthlyMap.get(ym) ?? { income: 0, expense: 0 };
    return {
      month: ym,
      label: formatYearMonthLabel(ym),
      income: bucket.income,
      expense: bucket.expense,
    };
  });

  const recentTransactions = [...baseFiltered]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 10)
    .map((tx) => ({
      id: tx.id,
      type: tx.type,
      date: tx.date,
      description: tx.description,
      category: tx.category,
      context: tx.context,
      amount: tx.amount,
      bankAccountId: tx.bankAccountId,
    }));

  const roundedCompany = roundCurrency(companyBalance);
  const roundedPersonal = roundCurrency(personalBalance);
  const roundedIncome = roundCurrency(incomeTotal);
  const roundedExpense = roundCurrency(expenseTotal);

  return {
    period,
    balances: {
      company: roundedCompany,
      personal: roundedPersonal,
      total: roundCurrency(roundedCompany + roundedPersonal),
    },
    summary: {
      income: roundedIncome,
      expense: roundedExpense,
      result: roundCurrency(roundedIncome - roundedExpense),
    },
    withdrawals: {
      total: roundCurrency(withdrawalsTotal),
      count: withdrawalsCount,
    },
    categories,
    cashFlow,
    recentTransactions,
  };
}
