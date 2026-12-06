import type { Category } from '@features/categories/types';
import type { FinancialTransaction, TransactionContext, TransactionType, TransactionFormValues } from '../../types';
import { filterTransactions, summarizeTransactions } from '../../validation';

export interface HistoryFilters {
  context: TransactionContext | 'ALL';
  type: TransactionType | 'ALL';
  categoryId: string | null;
  startDate: string | null;
  endDate: string | null;
  search: string;
}

export const emptyFilters: HistoryFilters = {
  context: 'ALL', type: 'ALL', categoryId: null, startDate: null, endDate: null, search: '',
};

export function compatibleCategories(categories: Category[], context: HistoryFilters['context'], type: HistoryFilters['type']) {
  return categories.filter(category => category.isActive &&
    (context === 'ALL' || category.context === context) &&
    (type === 'ALL' || category.transactionType === type));
}

export function changeScope(filters: HistoryFilters, patch: Partial<Pick<HistoryFilters, 'context' | 'type'>>, categories: Category[]) {
  const next = { ...filters, ...patch };
  const options = compatibleCategories(categories, next.context, next.type);
  return options.some(c => c.id === next.categoryId) ? next : { ...next, categoryId: null };
}

export function historyResult(items: FinancialTransaction[], filters: HistoryFilters, category?: Category) {
  const description = filters.search.trim().toLocaleLowerCase('pt-BR');
  const rows = filterTransactions(items, {
    context: category?.context ?? filters.context,
    type: category?.transactionType ?? filters.type,
    startDate: filters.startDate, endDate: filters.endDate,
  }).filter(item =>
    item.description.toLocaleLowerCase('pt-BR').includes(description) &&
    (!category || (item.category.toLocaleLowerCase('pt-BR') === category.name.toLocaleLowerCase('pt-BR') &&
      item.categoryType === category.origin))
  );
  return { rows, summary: summarizeTransactions(rows) };
}

export function validEditCategory(form: TransactionFormValues, original: FinancialTransaction, options: Category[]) {
  // Uma categoria histórica ocultada continua válida enquanto o vínculo original for preservado.
  const unchanged = form.context === original.context && form.type === original.type &&
    form.category === original.category && form.categoryType === original.categoryType;
  return unchanged || compatibleCategories(options, form.context, form.type).some(
    c => c.name === form.category && c.origin === form.categoryType
  );
}
