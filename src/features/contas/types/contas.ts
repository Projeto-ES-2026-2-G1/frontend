import type { CategoryShare, OverviewEntry } from '@features/dashboard/types/overview';

export type TipoConta = 'Pessoal' | 'Empresarial';
export type FiltroConta = TipoConta | 'Ambos';

export interface Conta {
  id: string;
  nome: string;
  tipo: TipoConta;
  imageUri?: string;
}

export interface ContaSummary {
  income: number;
  expenses: number;
  incomeVariationPct: number | null;
  expensesVariationPct: number | null;
}

export interface ContaDetalhe extends Conta {
  saldo: number;
  saldoInicial: number;
  instituicao?: string;
  empresaId?: string;
  summary: ContaSummary;
  entries: OverviewEntry[];
  expensesByCategory: CategoryShare[];
}

export interface NovaConta {
  nome: string;
  saldoInicial: number;
  instituicao?: string;
  tipo: TipoConta;
  empresaId?: string;
}

export type ContaEdicao = NovaConta & { imageUri?: string };