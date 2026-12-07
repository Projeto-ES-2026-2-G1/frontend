import {
  getTodayIsoDate,
  TRANSACTION_AMOUNT_MAX,
  TRANSACTION_DESCRIPTION_MAX_LENGTH,
} from '@features/transactions/validation';
import {
  formatDate,
  isValidDate,
  parseCurrency,
  toIsoDate,
} from '@shared/utils/masks';

export type MovimentoForm = {
  valor: string;
  /** DD/MM/AAAA */
  data: string;
  contaId: string | null;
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
    categoriaId: null,
    descricao: '',
    formaPagamento: null,
  };
}

export function validateMovimento(f: MovimentoForm): MovimentoErrors {
  const e: MovimentoErrors = {};
  const amount = parseCurrency(f.valor);

  if (amount <= 0) {
    e.valor = 'Informe um valor maior que zero.';
  } else if (amount > TRANSACTION_AMOUNT_MAX) {
    e.valor = 'O valor máximo permitido é R$ 99.999.999,99.';
  }

  if (!isValidDate(f.data)) {
    e.data = 'Data inválida.';
  } else if (toIsoDate(f.data) > getTodayIsoDate()) {
    e.data = 'A data não pode ser futura.';
  }

  if (!f.contaId) e.contaId = 'Selecione uma conta.';
  if (!f.categoriaId) e.categoriaId = 'Selecione uma categoria.';

  const descricao = f.descricao.trim();
  if (!descricao) {
    e.descricao = 'Informe uma descrição.';
  } else if (descricao.length > TRANSACTION_DESCRIPTION_MAX_LENGTH) {
    e.descricao = `Máximo de ${TRANSACTION_DESCRIPTION_MAX_LENGTH} caracteres.`;
  }

  return e;
}
