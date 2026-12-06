import { formatCurrency } from '@shared/utils/formatters';
import type { ContaDetalhe, ContaEdicao, NovaConta, TipoConta } from './types/contas';

export type ContaForm = {
  nome: string;
  saldo: string;
  instituicao: string;
  tipo: TipoConta | null;
  empresaId: string | null;
  imageUri: string | null;
};

export type ContaFormErrors = Partial<Record<keyof ContaForm, string>>;

export const INITIAL_FORM: ContaForm = {
  nome: '',
  saldo: '',
  instituicao: '',
  tipo: null,
  empresaId: null,
  imageUri: null,
};

const MAX_DIGITS = 12;

export function maskCurrency(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, MAX_DIGITS);
  const value = Number(digits) / 100;
  return value > 0 ? formatCurrency(value) : '';
}

export function parseCurrency(masked: string): number {
  const digits = masked.replace(/\D/g, '').slice(0, MAX_DIGITS);
  return Number(digits || '0') / 100;
}

export function validateConta(f: ContaForm): ContaFormErrors {
  const e: ContaFormErrors = {};
  if (!f.nome.trim()) e.nome = 'Campo obrigatório.';
  if (!f.tipo) e.tipo = 'Selecione o tipo da conta.';
  if (f.tipo === 'Empresarial' && !f.empresaId) {
    e.empresaId = 'Selecione a empresa.';
  }
  return e;
}

export function buildNovaConta(f: ContaForm, tipo: TipoConta): NovaConta {
  const instituicao = f.instituicao.trim();
  return {
    nome: f.nome.trim(),
    saldoInicial: parseCurrency(f.saldo),
    tipo,
    ...(instituicao ? { instituicao } : {}),
    ...(tipo === 'Empresarial' && f.empresaId ? { empresaId: f.empresaId } : {}),
  };
}

export function buildContaEdicao(f: ContaForm, tipo: TipoConta): ContaEdicao {
  return {
    ...buildNovaConta(f, tipo),
    ...(f.imageUri ? { imageUri: f.imageUri } : {}),
  };
}

export function formFromConta(c: ContaDetalhe): ContaForm {
  return {
    nome: c.nome,
    saldo: c.saldoInicial > 0 ? formatCurrency(c.saldoInicial) : '',
    instituicao: c.instituicao ?? '',
    tipo: c.tipo,
    empresaId: c.empresaId ?? null,
    imageUri: c.imageUri ?? null,
  };
}