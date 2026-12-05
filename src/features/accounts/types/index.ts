export type AccountContext = 'PERSONAL' | 'COMPANY';

export type AccountContextFilter = 'todos' | 'empresa' | 'pessoal';

export interface BankAccount {
  id: string;
  name: string;
  financialInstitution: string | null;
  agency: string | null;
  accountNumber: string | null;
  initialBalance: number;
  currentBalance: number;
  context: AccountContext;
  companyId: string | null;
  /** Quantidade de lançamentos vinculados (usado para bloquear exclusão). */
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
  companyId?: string | null;
  financialInstitution?: string | null;
  agency?: string | null;
  accountNumber?: string | null;
}

export interface BankAccountFormValues {
  name: string;
  initialBalance: string;
  context: AccountContext;
  companyId: string;
  financialInstitution: string;
  agency: string;
  accountNumber: string;
}

export interface BankAccountFormErrors {
  name?: string;
  initialBalance?: string;
  context?: string;
  companyId?: string;
  financialInstitution?: string;
  agency?: string;
  accountNumber?: string;
}
