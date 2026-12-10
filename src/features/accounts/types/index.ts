export type AccountContext = 'PERSONAL' | 'COMPANY';

export type AccountContextFilter = 'todos' | 'empresa' | 'pessoal';

export interface BankAccount {
  id: string;
  name: string;
  financialInstitution: string | null;
  initialBalance: number;
  currentBalance: number;
  context: AccountContext;
  /** Quantidade de lançamentos vinculados (usado para bloquear exclusão no modo mock). */
  transactionsCount: number;
  /** Flag auxiliar para respostas da API que informam apenas a existência de vínculo. */
  hasTransactions: boolean;
  initialBalanceUpdatedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface BankAccountPayload {
  name: string;
  initialBalance: number;
  context: AccountContext;
  financialInstitution?: string | null;
}

export interface BankAccountFormValues {
  name: string;
  initialBalance: string;
  context: AccountContext;
  financialInstitution: string;
}

export interface BankAccountFormErrors {
  name?: string;
  initialBalance?: string;
  context?: string;
  financialInstitution?: string;
}
