import { beforeEach, expect, it, vi } from 'vitest';
import type { Category } from '../src/features/categories/types';
import type { FinancialTransaction } from '../src/features/transactions/types';
import { changeScope, compatibleCategories, emptyFilters, historyResult, validEditCategory } from '../src/features/transactions/components/mobile/history-model';
import { deleteTransaction, listTransactions, updateTransaction } from '../src/features/transactions/service/transaction.service';
import { writeLocalTransactions } from '../src/features/transactions/service/transaction-storage';
import { getCurrentMonthRange, toTransactionFormValues, toTransactionPayload, validateDateRange, validateTransactionForm } from '../src/features/transactions/validation';

vi.mock('@shared/api', () => ({ isMockApiMode: () => true }));
vi.mock('@features/auth/service/auth-session', () => ({ getAuthUserId: () => 'ana', getAuthToken: () => 'teste' }));
vi.mock('@features/accounts/service', () => ({
  ensureDefaultAccounts: async () => ({ personal: { id: 'pf' }, company: { id: 'pj' } }),
  applyLocalAccountBalanceDelta: vi.fn(),
}));

const income: FinancialTransaction = {
  id: '1', type: 'INCOME', context: 'COMPANY', amount: 120.50, date: '2026-11-30',
  description: 'Consultoria Ana', category: 'Projetos', categoryType: 'CUSTOM', paymentMethod: null, bankAccountId: 'pj',
};
const expense: FinancialTransaction = {
  ...income, id: '2', type: 'EXPENSE', context: 'PERSONAL', amount: 20.10,
  date: '2026-12-01', description: 'Compra da feira', category: 'Alimentação', categoryType: 'STANDARD', bankAccountId: 'pf',
};
const project: Category = {
  id: 'categoria-1', name: 'Projetos', context: 'COMPANY', origin: 'CUSTOM',
  transactionType: 'INCOME', userId: 'ana', isActive: true, transactionsCount: 1, hasTransactions: true,
};
const personal: Category = { ...project, id: 'categoria-2', context: 'PERSONAL' };
const hidden: Category = { ...project, id: 'oculta', name: 'Antiga', isActive: false };
const catalog = [project, personal, hidden];

beforeEach(() => writeLocalTransactions([income, expense]));

it('combina busca por descrição, contexto, tipo, categoria e datas inclusivas', () => {
  const nearMiss = { ...income, id: '3', category: 'Cursos' };
  const filters = { ...emptyFilters, context: income.context, type: income.type, categoryId: project.id,
    search: '  CONSULTORIA ', startDate: income.date, endDate: income.date };
  const result = historyResult([expense, income, nearMiss], filters, project);
  expect(result.rows).toEqual([income]);
  expect(result.summary).toEqual({ count: 1, incomeTotal: 120.50, expenseTotal: 0, balance: 120.50 });
  expect(historyResult([income], { ...emptyFilters, search: 'Projetos' }).rows).toEqual([]);
});

it('distingue categorias de mesmo nome nos contextos pessoal e empresarial', () => {
  const other = { ...income, id: '3', context: personal.context };
  expect(historyResult([income, other], { ...emptyFilters, categoryId: personal.id }, personal).rows).toEqual([other]);
});

it('mantém a categoria em filtros compatíveis e limpa a seleção incompatível', () => {
  const current = { ...emptyFilters, categoryId: project.id };
  expect(changeScope(current, { type: 'INCOME' }, catalog).categoryId).toBe(project.id);
  expect(changeScope(current, { context: 'PERSONAL' }, catalog).categoryId).toBeNull();
  expect(compatibleCategories(catalog, 'COMPANY', 'INCOME')).toEqual([project]);
});

it('valida limites de período, campos vazios e mês bissexto', () => {
  expect(validateDateRange('02/12/2026', '01/12/2026').error).toBeTruthy();
  expect(validateDateRange('31/02/2024', '').error).toBeTruthy();
  expect(validateDateRange('', '01/12/2026')).toEqual({ startDate: null, endDate: '2026-12-01', error: null });
  expect(getCurrentMonthRange(new Date(2024, 1, 15))).toEqual({ startDate: '2024-02-01', endDate: '2024-02-29' });
});

it('ordena lançamentos do serviço e soma apenas o período selecionado', async () => {
  const rows = await listTransactions();
  expect(rows.map(item => item.id)).toEqual(['2', '1']);
  expect(historyResult(rows, emptyFilters).summary.balance).toBe(100.40);
  const december = getCurrentMonthRange(new Date(2026, 11, 5));
  expect(historyResult(rows, { ...emptyFilters, ...december }).summary.balance).toBe(-20.10);
});

it('preserva uma categoria histórica oculta e exige compatibilidade ao trocar tipo ou contexto', () => {
  const form = toTransactionFormValues(income);
  expect(validEditCategory(form, income, [])).toBe(true);
  expect(validEditCategory({ ...form, type: 'EXPENSE' }, income, catalog)).toBe(false);
  expect(validEditCategory({ ...form, context: 'PERSONAL' }, income, catalog)).toBe(true);
  expect(validEditCategory({ ...form, context: 'PERSONAL', categoryType: 'STANDARD' }, income, catalog)).toBe(false);
});

it('reutiliza as validações de valor positivo, descrição e data', () => {
  const invalid = { ...toTransactionFormValues(income), amount: '0,00', date: '31/02/2026', description: ' ' };
  expect(Object.keys(validateTransactionForm(invalid)).sort()).toEqual(['amount', 'date', 'description']);
});

it('recalcula totais após edição e exclusão com o serviço usado pela tela', async () => {
  const edit = { ...toTransactionFormValues(income), amount: '180,75', description: 'Projeto especial' };
  const saved = await updateTransaction(income, toTransactionPayload(edit));
  const rows = await listTransactions();
  expect(historyResult(rows, { ...emptyFilters, search: 'Consultoria' }).rows).toEqual([]);
  expect(historyResult(rows, emptyFilters).summary.balance).toBe(160.65);
  await deleteTransaction(saved);
  expect(historyResult(await listTransactions(), emptyFilters).summary).toEqual({
    count: 1, incomeTotal: 0, expenseTotal: 20.10, balance: -20.10,
  });
});

it('troca de contexto sem conta explícita usa a conta padrão do novo contexto', async () => {
  const form = { ...toTransactionFormValues(income), context: personal.context, bankAccountId: '' };
  expect((await updateTransaction(income, toTransactionPayload(form))).bankAccountId).toBe('pf');
});
