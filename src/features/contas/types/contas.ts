export type TipoConta = 'Pessoal' | 'Empresarial';
export type FiltroConta = TipoConta | 'Ambos';

export interface Conta {
  id: string;
  nome: string;
  tipo: TipoConta;
}