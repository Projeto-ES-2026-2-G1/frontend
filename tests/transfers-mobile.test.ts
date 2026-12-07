import { beforeEach, expect, it } from 'vitest';
import { saveAuthSession } from '../src/features/auth/service/auth-session';
import {
  createConta, deleteConta, fetchContaDetalhe, fetchContas, toTransferAccount, transferirEntreContas,
} from '../src/features/contas/service/contas.service';
import { clearLocalTransfersCache, readLocalTransfers } from '../src/features/transactions/service/transfer-storage';
import { toTransferFormValues } from '../src/features/transactions/validation';

beforeEach(() => {
  saveAuthSession({ userId: 'ana', token: 'teste' });
  clearLocalTransfersCache();
});

async function setup() {
  const empresa = await createConta({ nome: 'Loja', tipo: 'Empresarial', saldoInicial: 200, empresaId: 'loja' });
  const pessoal = await createConta({ nome: 'Carteira', tipo: 'Pessoal', saldoInicial: 50 });
  const accounts = (await fetchContas()).map(toTransferAccount);
  const values = { ...toTransferFormValues(accounts), amount: '12,35', date: '15/01/2025' };
  return { empresa, pessoal, values };
}

it('registra retirada entre as contas do cadastro mobile e atualiza ambos os saldos', async () => {
  const { empresa, pessoal, values } = await setup();
  const transfer = transferirEntreContas(values);
  expect(transfer).toMatchObject({
    direction: 'COMPANY_TO_PERSONAL', sourceAccountId: empresa.id, destinationAccountId: pessoal.id,
    amount: 12.35, date: '2025-01-15', description: null,
  });
  expect(readLocalTransfers()).toEqual([transfer]);
  expect((await fetchContaDetalhe(empresa.id))?.saldo).toBe(187.65);
  expect((await fetchContaDetalhe(pessoal.id))?.saldo).toBe(62.35);
});

it('registra aporte na empresa selecionada e mantém as demais contas intactas', async () => {
  const { empresa, pessoal, values } = await setup();
  const outra = await createConta({ nome: 'Filial', tipo: 'Empresarial', saldoInicial: 0, empresaId: 'filial' });
  const transfer = transferirEntreContas({
    ...values, sourceAccountId: pessoal.id, destinationAccountId: outra.id, description: '  Aporte  ',
  });
  expect(transfer).toMatchObject({ direction: 'PERSONAL_TO_COMPANY', description: 'Aporte' });
  expect((await fetchContaDetalhe(empresa.id))?.saldo).toBe(200);
  expect((await fetchContaDetalhe(pessoal.id))?.saldo).toBe(37.65);
  expect((await fetchContaDetalhe(outra.id))?.saldo).toBe(12.35);
});

it.each([
  { amount: '0' }, { amount: '-1' }, { amount: 'abc' }, { date: '31/02/2025' },
  { date: '01/01/2999' }, { description: 'x'.repeat(101) },
])('rejeita dados inválidos sem alterar saldo ou gravar operação (%j)', async patch => {
  const { empresa, pessoal, values } = await setup();
  expect(() => transferirEntreContas({ ...values, ...patch })).toThrow();
  expect(readLocalTransfers()).toHaveLength(0);
  expect((await fetchContaDetalhe(empresa.id))?.saldo).toBe(200);
  expect((await fetchContaDetalhe(pessoal.id))?.saldo).toBe(50);
});

it('rejeita a mesma conta, contas do mesmo contexto e destino excluído', async () => {
  const { empresa, pessoal, values } = await setup();
  const outra = await createConta({ nome: 'Filial', tipo: 'Empresarial', saldoInicial: 0 });
  for (const id of [empresa.id, outra.id]) {
    expect(() => transferirEntreContas({ ...values, destinationAccountId: id })).toThrow();
  }
  await deleteConta(pessoal.id);
  expect(() => transferirEntreContas(values)).toThrow();
  expect(readLocalTransfers()).toHaveLength(0);
  expect((await fetchContaDetalhe(empresa.id))?.saldo).toBe(200);
});

it('descarta o catálogo da sessão anterior e impede enviar o formulário antigo', async () => {
  const { values } = await setup();
  saveAuthSession({ userId: 'outra-pessoa', token: 'outra-sessao' });
  expect(await fetchContas()).toEqual([]);
  expect(() => transferirEntreContas(values)).toThrow();
  expect(readLocalTransfers()).toHaveLength(0);
});
