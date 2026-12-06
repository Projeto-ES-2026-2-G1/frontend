import type { ApiCategoryType, ApiContext, ApiTransactionType } from '@shared/types';

export type TransactionType = ApiTransactionType;
export type TransactionContext = ApiContext;
export type TransactionCategoryType = ApiCategoryType;

export type TransactionFilterType = 'ALL' | TransactionType | 'TRANSFER';

export type PaymentMethodOption =
  | 'PIX'
  | 'Débito'
  | 'Crédito'
  | 'Dinheiro'
  | 'Boleto'
  | 'Transferência';

export interface FinancialTransaction {
  id: string;
  type: TransactionType;
  amount: number;
  /** Data no formato ISO local (`AAAA-MM-DD`). */
  date: string;
  description: string;
  category: string;
  categoryId?: string;
  categoryType: TransactionCategoryType;
  context: TransactionContext;
  bankAccountId: string;
  paymentMethod: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface TransactionPayload {
  type: TransactionType;
  amount: number;
  /** Data no formato ISO local (`AAAA-MM-DD`). */
  date: string;
  description: string;
  category: string;
  categoryType: TransactionCategoryType;
  context: TransactionContext;
  bankAccountId?: string | null;
  paymentMethod?: string | null;
}

export interface TransactionFormValues {
  type: TransactionType;
  context: TransactionContext;
  category: string;
  categoryType: TransactionCategoryType;
  amount: string;
  /** Data exibida em `DD/MM/AAAA` no formulário. */
  date: string;
  description: string;
  paymentMethod: string;
  bankAccountId: string;
}

export interface TransactionFormErrors {
  type?: string;
  context?: string;
  category?: string;
  amount?: string;
  date?: string;
  description?: string;
  paymentMethod?: string;
  bankAccountId?: string;
}

export interface TransactionFilterCriteria {
  searchQuery?: string;
  startDate?: string | null;
  endDate?: string | null;
  context?: TransactionContext | 'ALL';
  type?: 'ALL' | TransactionType;
  category?: string;
  bankAccountId?: string | null;
  companyId?: string | null;
}

export interface TransactionSummary {
  incomeTotal: number;
  expenseTotal: number;
  balance: number;
  count: number;
}
