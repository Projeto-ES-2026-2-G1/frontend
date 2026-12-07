import { getSessionId } from '@features/auth/service/auth-session';
import { roundCurrency } from '@features/accounts/validation';
import { recordLocalTransfer } from '@features/transactions/service/transfer.service';
import type { TransferFormValues } from '@features/transactions/types';
import { toTransferPayload, validateTransferForm } from '@features/transactions/validation';
import { createEmptyCashFlow } from '@features/dashboard/service/dashboard.service';
import type { MonthlyCashFlow } from '@features/dashboard/types/overview';
import type { Conta, ContaDetalhe, ContaEdicao, NovaConta } from '../types/contas';

/* ------------------------------------------------------------------ */
/* ARMAZENAMENTO PROVISÓRIO: só vale enquanto a sessão está aberta.    */
/* TODO: apagar este bloco quando a API existir e fazer cada função    */
/* abaixo chamar o back.                                               */
/* ------------------------------------------------------------------ */
const sessionContas = new Map<string, ContaDetalhe>();
let sessionOwner = -1;

/** Esvazia o armazenamento quando começa uma sessão nova (novo login). */
function contasDaSessao(): Map<string, ContaDetalhe> {
  const current = getSessionId();
  if (sessionOwner !== current) {
    sessionContas.clear();
    sessionOwner = current;
  }
  return sessionContas;
}

function toConta({ id, nome, tipo, imageUri }: ContaDetalhe): Conta {
  return { id, nome, tipo, imageUri };
}

export function toTransferAccount(conta: Conta) {
  const context = conta.tipo === 'Empresarial' ? 'COMPANY' as const : 'PERSONAL' as const;
  return { id: conta.id, name: conta.nome, context };
}

/** Usa o catálogo da sessão no momento da confirmação, inclusive após edição ou exclusão. */
export function transferirEntreContas(values: TransferFormValues) {
  const contas = contasDaSessao();
  const accounts = Array.from(contas.values(), toTransferAccount);
  const errors = validateTransferForm(values, accounts);
  const firstError = Object.values(errors).find(Boolean);
  if (firstError) throw new Error(firstError);

  const source = contas.get(values.sourceAccountId);
  const destination = contas.get(values.destinationAccountId);
  if (!source || !destination) throw new Error('Selecione contas válidas de origem e destino.');

  const transfer = recordLocalTransfer(toTransferPayload(values, accounts), accounts);
  contas.set(source.id, { ...source, saldo: roundCurrency(source.saldo - transfer.amount) });
  contas.set(destination.id, { ...destination, saldo: roundCurrency(destination.saldo + transfer.amount) });
  return transfer;
}

/** Atualiza o saldo em memória de uma conta da sessão após receita (+) ou despesa (-). */
export function aplicarMovimentoNaConta(contaId: string, delta: number): void {
  const contas = contasDaSessao();
  const conta = contas.get(contaId);
  if (!conta) return;
  contas.set(contaId, { ...conta, saldo: roundCurrency(conta.saldo + delta) });
}

export async function fetchContas(): Promise<Conta[]> {
  return Array.from(contasDaSessao().values(), toConta);
}

export async function fetchContaDetalhe(id: string): Promise<ContaDetalhe | null> {
  return contasDaSessao().get(id) ?? null;
}

export async function createConta(nova: NovaConta): Promise<Conta> {
  const db = contasDaSessao();
  const conta: ContaDetalhe = {
    id: `local-${Date.now()}-${db.size}`,
    nome: nova.nome,
    tipo: nova.tipo,
    saldo: nova.saldoInicial,
    saldoInicial: nova.saldoInicial,
    instituicao: nova.instituicao,
    empresaId: nova.empresaId,
    summary: {
      income: 0,
      expenses: 0,
      incomeVariationPct: null,
      expensesVariationPct: null,
    },
    entries: [],
    expensesByCategory: [],
  };
  db.set(conta.id, conta);
  return toConta(conta);
}

export async function updateConta(id: string, dados: ContaEdicao): Promise<Conta> {
  const db = contasDaSessao();
  const atual = db.get(id);
  if (!atual) throw new Error('Conta não encontrada.');

  const atualizada: ContaDetalhe = {
    ...atual,
    nome: dados.nome,
    tipo: dados.tipo,
    instituicao: dados.instituicao,
    empresaId: dados.empresaId,
    imageUri: dados.imageUri,
    saldoInicial: dados.saldoInicial,
    saldo: atual.saldo + (dados.saldoInicial - atual.saldoInicial),
  };
  db.set(id, atualizada);
  return toConta(atualizada);
}

export async function deleteConta(id: string): Promise<void> {
  const removida = contasDaSessao().delete(id);
  if (!removida) throw new Error('Conta não encontrada.');
}

/* ------------------- fim do armazenamento provisório -------------- */

// TODO: trocar pela chamada à API do fluxo de caixa da conta.
export async function fetchContaCashFlow(
  id: string,
  months: number,
): Promise<MonthlyCashFlow[]> {
  void id;
  return createEmptyCashFlow(months);
}