import { type } from 'arktype';

export type ApiContext = 'PERSONAL' | 'COMPANY';
export type ApiCategoryType = 'STANDARD' | 'CUSTOM';
export type ApiTransactionType = 'INCOME' | 'EXPENSE';
export type ApiTransferDirection = 'COMPANY_TO_PERSONAL' | 'PERSONAL_TO_COMPANY';

export const apiContextSchema = type("'PERSONAL' | 'COMPANY'");
export const apiCategoryTypeSchema = type("'STANDARD' | 'CUSTOM'");
export const apiTransactionTypeSchema = type("'INCOME' | 'EXPENSE'");
export const apiTransferDirectionSchema = type(
  "'COMPANY_TO_PERSONAL' | 'PERSONAL_TO_COMPANY'"
);
export const apiNumericSchema = type('number | string');

/**
 * Converte números ou strings decimais vindos da API (`BigDecimal` JSON) com precisão de 2 casas.
 */
export function parseApiNumeric(value: number | string): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    return 0;
  }
  return Math.round((numeric + Number.EPSILON) * 100) / 100;
}

export interface ApiAuthUserDto {
  id: string;
  document?: string | null;
  name: string;
  email: string;
  phone?: string | null;
  createdAt: string;
  updatedAt: string;
}

export const apiAuthUserSchema = type({
  id: 'string',
  'document?': 'string | null',
  name: 'string',
  email: 'string',
  'phone?': 'string | null',
  createdAt: 'string',
  updatedAt: 'string',
});

export interface ApiAccessTokenResponseDto {
  token: string;
  createdAt: string;
}

export const apiAccessTokenResponseSchema = type({
  token: 'string',
  createdAt: 'string',
});

export interface ApiUserRegistrationResponseDto {
  userId: string;
  token: string;
  createdAt: string;
}

export const apiUserRegistrationResponseSchema = type({
  userId: 'string',
  token: 'string',
  createdAt: 'string',
});

export interface ApiCompanyDto {
  id: string;
  name: string;
  fantasyName?: string | null;
  businessType: string;
  cnpj: string;
  userId: string;
  primaryCompany: boolean;
}

export const apiCompanyDtoSchema = type({
  id: 'string',
  name: 'string',
  'fantasyName?': 'string | null',
  businessType: 'string',
  cnpj: 'string',
  userId: 'string',
  primaryCompany: 'boolean',
});

export interface ApiBankAccountDto {
  id: string;
  name: string;
  financialInstitution?: string | null;
  initialBalance: number | string;
  currentBalance: number | string;
  initialBalanceUpdatedAt?: string | null;
  context: ApiContext;
  userId?: string;
}

export const apiBankAccountDtoSchema = type({
  id: 'string',
  name: 'string',
  'financialInstitution?': 'string | null',
  initialBalance: apiNumericSchema,
  currentBalance: apiNumericSchema,
  'initialBalanceUpdatedAt?': 'string | null',
  context: apiContextSchema,
  'userId?': 'string',
});

export interface ApiCategoryDto {
  id: string;
  name: string;
  context: ApiContext;
  type: ApiCategoryType;
  userId?: string | null;
}

export const apiCategoryDtoSchema = type({
  id: 'string',
  name: 'string',
  context: apiContextSchema,
  type: apiCategoryTypeSchema,
  'userId?': 'string | null',
});

export interface ApiIncomeRequest {
  amount: number;
  date: string;
  description: string;
  category: string;
  categoryType: ApiCategoryType;
  context: ApiContext;
  bankAccountId: string;
}

export interface ApiIncomeDto {
  id: string;
  amount: number | string;
  date: string;
  description: string;
  category: string;
  categoryType: ApiCategoryType;
  context: ApiContext;
  bankAccountId: string;
}

export const apiIncomeDtoSchema = type({
  id: 'string',
  amount: apiNumericSchema,
  date: 'string',
  description: 'string',
  category: 'string',
  categoryType: apiCategoryTypeSchema,
  context: apiContextSchema,
  bankAccountId: 'string',
});

export const apiIncomeListSchema = apiIncomeDtoSchema.array();

export interface ApiExpenseRequest {
  amount: number;
  date: string;
  description: string;
  category: string;
  categoryType: ApiCategoryType;
  context: ApiContext;
  bankAccountId: string;
  paymentMethod?: string | null;
}

export interface ApiExpenseDto {
  id: string;
  amount: number | string;
  date: string;
  description: string;
  category: string;
  categoryType: ApiCategoryType;
  context: ApiContext;
  bankAccountId: string;
  paymentMethod?: string | null;
}

export const apiExpenseDtoSchema = type({
  id: 'string',
  amount: apiNumericSchema,
  date: 'string',
  description: 'string',
  category: 'string',
  categoryType: apiCategoryTypeSchema,
  context: apiContextSchema,
  bankAccountId: 'string',
  'paymentMethod?': 'string | null',
});

export const apiExpenseListSchema = apiExpenseDtoSchema.array();

export interface ApiDashboardPeriodDto {
  startDate: string;
  endDate: string;
}

export interface ApiDashboardBalancesDto {
  company: number | string;
  personal: number | string;
  total: number | string;
}

export interface ApiDashboardSummaryDto {
  income: number | string;
  expense: number | string;
  result: number | string;
}

export interface ApiDashboardWithdrawalsDto {
  total: number | string;
  count: number | string;
}

export interface ApiDashboardCategoryTotalDto {
  type: ApiTransactionType;
  context: ApiContext;
  category: string;
  total: number | string;
}

export interface ApiDashboardMonthlyFlowDto {
  month: string;
  income: number | string;
  expense: number | string;
}

export interface ApiDashboardRecentTransactionDto {
  id: string;
  type: ApiTransactionType;
  date: string;
  description: string;
  category: string;
  context: ApiContext;
  amount: number | string;
  bankAccountId: string;
}

export interface ApiDashboardDto {
  period: ApiDashboardPeriodDto;
  balances: ApiDashboardBalancesDto;
  summary: ApiDashboardSummaryDto;
  withdrawals: ApiDashboardWithdrawalsDto;
  categories: ApiDashboardCategoryTotalDto[];
  cashFlow: ApiDashboardMonthlyFlowDto[];
  recentTransactions: ApiDashboardRecentTransactionDto[];
}

const apiDashboardCategoryTotalSchema = type({
  type: apiTransactionTypeSchema,
  context: apiContextSchema,
  category: 'string',
  total: apiNumericSchema,
});

const apiDashboardMonthlyFlowSchema = type({
  month: 'string',
  income: apiNumericSchema,
  expense: apiNumericSchema,
});

const apiDashboardRecentTransactionSchema = type({
  id: 'string',
  type: apiTransactionTypeSchema,
  date: 'string',
  description: 'string',
  category: 'string',
  context: apiContextSchema,
  amount: apiNumericSchema,
  bankAccountId: 'string',
});

export const apiDashboardDtoSchema = type({
  period: {
    startDate: 'string',
    endDate: 'string',
  },
  balances: {
    company: apiNumericSchema,
    personal: apiNumericSchema,
    total: apiNumericSchema,
  },
  summary: {
    income: apiNumericSchema,
    expense: apiNumericSchema,
    result: apiNumericSchema,
  },
  withdrawals: {
    total: apiNumericSchema,
    count: apiNumericSchema,
  },
  categories: apiDashboardCategoryTotalSchema.array(),
  cashFlow: apiDashboardMonthlyFlowSchema.array(),
  recentTransactions: apiDashboardRecentTransactionSchema.array(),
});

export interface ApiTransferDto {
  id: string;
  sourceAccountId: string;
  destinationAccountId: string;
  direction: ApiTransferDirection;
  amount: number | string;
  date: string;
  description?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export const apiTransferDtoSchema = type({
  id: 'string',
  sourceAccountId: 'string',
  destinationAccountId: 'string',
  direction: apiTransferDirectionSchema,
  amount: apiNumericSchema,
  date: 'string',
  'description?': 'string | null',
  'createdAt?': 'string',
  'updatedAt?': 'string',
});
