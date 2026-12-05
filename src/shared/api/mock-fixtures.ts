import type { ApiExpenseDto, ApiIncomeDto } from './contracts';

export interface MockTransactionFixture {
  type: 'INCOME' | 'EXPENSE';
  payload: ApiIncomeDto | ApiExpenseDto;
}

/**
 * Fixtures alinhadas aos DTOs da `dev` do back-end para testes e demonstrações sob demanda.
 * Por padrão, o armazenamento local inicia vazio para manter coerência com contas de saldo R$ 0,00.
 */
export const MOCK_TRANSACTION_FIXTURES: readonly MockTransactionFixture[] = [
  {
    type: 'INCOME',
    payload: {
      id: 'fixture-income-1',
      amount: 3250,
      date: '2026-12-03',
      description: 'Venda de serviços de consultoria MEI',
      category: 'Vendas',
      categoryType: 'STANDARD',
      context: 'COMPANY',
      bankAccountId: 'account-company-default',
    },
  },
  {
    type: 'EXPENSE',
    payload: {
      id: 'fixture-expense-1',
      amount: 420.5,
      date: '2026-12-04',
      description: 'Compra de insumos e embalagens',
      category: 'Estoque',
      categoryType: 'STANDARD',
      context: 'COMPANY',
      bankAccountId: 'account-company-default',
      paymentMethod: 'PIX',
    },
  },
  {
    type: 'EXPENSE',
    payload: {
      id: 'fixture-expense-2',
      amount: 145.9,
      date: '2026-12-05',
      description: 'Supermercado da semana',
      category: 'Alimentação',
      categoryType: 'STANDARD',
      context: 'PERSONAL',
      bankAccountId: 'account-personal-default',
      paymentMethod: 'Débito',
    },
  },
] as const;
