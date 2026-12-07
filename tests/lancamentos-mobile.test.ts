import { beforeEach, expect, it } from 'vitest';
import { saveAuthSession } from '../src/features/auth/service/auth-session';
import {
  aplicarMovimentoNaConta,
  createConta,
  fetchContaDetalhe,
} from '../src/features/contas/service/contas.service';
import { validateMovimento, type MovimentoForm } from '../src/features/lancamentos/form';
import { formatDate } from '../src/shared/utils/masks';

beforeEach(() => {
  saveAuthSession({ userId: 'bianka', token: 'teste' });
});

function validForm(patch: Partial<MovimentoForm> = {}): MovimentoForm {
  return {
    valor: 'R$ 150,00',
    data: formatDate(new Date()),
    contaId: 'conta-1',
    categoriaId: 'cat-1',
    descricao: 'Venda de produtos',
    formaPagamento: null,
    ...patch,
  };
}

it('valida formulário completo e rejeita valor, data, conta, categoria e descrição inválidos', () => {
  expect(validateMovimento(validForm())).toEqual({});

  expect(validateMovimento(validForm({ valor: 'R$ 0,00' })).valor).toBeTruthy();
  expect(validateMovimento(validForm({ valor: '' })).valor).toBeTruthy();
  expect(validateMovimento(validForm({ valor: 'R$ 100.000.000,00' })).valor).toBeTruthy();
  expect(validateMovimento(validForm({ data: '31/02/2025' })).data).toBeTruthy();
  expect(validateMovimento(validForm({ data: '01/01/2999' })).data).toBeTruthy();
  expect(validateMovimento(validForm({ contaId: null })).contaId).toBeTruthy();
  expect(validateMovimento(validForm({ categoriaId: null })).categoriaId).toBeTruthy();
  expect(validateMovimento(validForm({ descricao: '   ' })).descricao).toBeTruthy();
  expect(validateMovimento(validForm({ descricao: 'x'.repeat(101) })).descricao).toBeTruthy();
});

it('atualiza o saldo da conta da sessão após registrar receita ou despesa', async () => {
  const conta = await createConta({
    nome: 'Conta MEI',
    tipo: 'Empresarial',
    saldoInicial: 100,
    empresaId: 'emp-1',
  });

  aplicarMovimentoNaConta(conta.id, 55.25);
  expect((await fetchContaDetalhe(conta.id))?.saldo).toBe(155.25);

  aplicarMovimentoNaConta(conta.id, -30.1);
  expect((await fetchContaDetalhe(conta.id))?.saldo).toBe(125.15);
});
