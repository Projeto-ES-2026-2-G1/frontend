import {
  formatDate,
  isValidDate,
  parseCurrency,
  toIsoDate,
} from '@shared/utils/masks';
import type { NovoLancamento, TipoMovimento } from './types/lancamentos';

export type MovimentoForm = {
  valor: string;
  /** DD/MM/AAAA */
  data: string;
  /** Despesa e receita: a conta. Transferência: a conta de origem. */
  contaId: string | null;
  /** Só na transferência. */
  contaDestinoId: string | null;
  /** Só na despesa e na receita. */
  categoriaId: string | null;
  descricao: string;
  /** Só na despesa (opcional). */
  formaPagamento: string | null;
};

export type MovimentoErrors = Partial<Record<keyof MovimentoForm, string>>;

/** Começa com a data de hoje. */
export function createInitialForm(): MovimentoForm {
  return {
    valor: '',
    data: formatDate(new Date()),
    contaId: null,
    contaDestinoId: null,
    categoriaId: null,
    descricao: '',
    formaPagamento: null,
  };
}

export function validateMovimento(
  tipo: TipoMovimento,
  f: MovimentoForm,
): MovimentoErrors {
  const e: MovimentoErrors = {};

  if (parseCurrency(f.valor) <= 0) e.valor = 'Informe um valor maior que zero.';
  if (!isValidDate(f.data)) e.data = 'Data inválida.';

  if (tipo === 'transferencia') {
    if (!f.contaId) e.contaId = 'Selecione a conta de origem.';
    if (!f.contaDestinoId) {
      e.contaDestinoId = 'Selecione a conta de destino.';
    } else if (f.contaDestinoId === f.contaId) {
      e.contaDestinoId = 'A conta de destino deve ser diferente da origem.';
    }
  } else {
    if (!f.contaId) e.contaId = 'Selecione uma conta.';
    if (!f.categoriaId) e.categoriaId = 'Selecione uma categoria.';
  }

  if (f.descricao.trim().length > 200) e.descricao = 'Máximo de 200 caracteres.';
  return e;
}

/** Devolve null se faltar algum campo obrigatório (a validação já cobre isso). */
export function buildNovoLancamento(
  tipo: TipoMovimento,
  f: MovimentoForm,
): NovoLancamento | null {
  const descricao = f.descricao.trim();
  const base = {
    valor: parseCurrency(f.valor),
    data: toIsoDate(f.data),
    ...(descricao ? { descricao } : {}),
  };

  if (tipo === 'transferencia') {
    if (!f.contaId || !f.contaDestinoId) return null;
    return {
      tipo,
      ...base,
      contaOrigemId: f.contaId,
      contaDestinoId: f.contaDestinoId,
    };
  }

  if (!f.contaId || !f.categoriaId) return null;

  if (tipo === 'despesa') {
    return {
      tipo,
      ...base,
      contaId: f.contaId,
      categoriaId: f.categoriaId,
      ...(f.formaPagamento ? { formaPagamento: f.formaPagamento } : {}),
    };
  }

  return { tipo, ...base, contaId: f.contaId, categoriaId: f.categoriaId };
}