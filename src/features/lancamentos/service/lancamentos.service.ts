import type { Categoria, NovoLancamento } from '../types/lancamentos';

// TODO: trocar pela chamada à API de categorias do usuário. Enquanto isso,
// devolve as categorias padrão.
const CATEGORIAS_PADRAO: Categoria[] = [
  { id: 'despesa-fornecedores', nome: 'Fornecedores', tipo: 'despesa' },
  { id: 'despesa-funcionarios', nome: 'Funcionários', tipo: 'despesa' },
  { id: 'despesa-impostos', nome: 'Impostos (DAS)', tipo: 'despesa' },
  { id: 'despesa-aluguel', nome: 'Aluguel', tipo: 'despesa' },
  { id: 'despesa-marketing', nome: 'Marketing', tipo: 'despesa' },
  { id: 'despesa-outros', nome: 'Outros', tipo: 'despesa' },
  { id: 'receita-vendas', nome: 'Vendas', tipo: 'receita' },
  { id: 'receita-servicos', nome: 'Serviços', tipo: 'receita' },
  { id: 'receita-rendimentos', nome: 'Rendimentos', tipo: 'receita' },
  { id: 'receita-outros', nome: 'Outros', tipo: 'receita' },
];

export async function fetchCategorias(): Promise<Categoria[]> {
  return CATEGORIAS_PADRAO;
}

// TODO: trocar pela chamada à API que registra o lançamento. Por enquanto o
// envio é simulado: a tela mostra sucesso, mas nada é salvo.
export async function createLancamento(novo: NovoLancamento): Promise<void> {
  void novo;
}