export type TipoMovimento = 'despesa' | 'receita' | 'transferencia';

export interface Categoria {
  id: string;
  nome: string;
  tipo: 'despesa' | 'receita';
}

interface LancamentoBase {
  valor: number;
  data: string;
  descricao?: string;
}

export type NovoLancamento =
  | (LancamentoBase & {
      tipo: 'despesa';
      contaId: string;
      categoriaId: string;
      formaPagamento?: string;
    })
  | (LancamentoBase & {
      tipo: 'receita';
      contaId: string;
      categoriaId: string;
    })
  | (LancamentoBase & {
      tipo: 'transferencia';
      contaOrigemId: string;
      contaDestinoId: string;
    });