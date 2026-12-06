import { getSessionId } from '@features/auth/service';
import { createEmptyCashFlow } from '@features/dashboard/service/dashboard.service';
import type { MonthlyCashFlow } from '@features/dashboard/types/overview';
import type { Conta, ContaDetalhe, NovaConta } from '../types/contas';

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

export async function fetchContas(): Promise<Conta[]> {
  return Array.from(contasDaSessao().values(), ({ id, nome, tipo }) => ({
    id,
    nome,
    tipo,
  }));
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
    instituicao: nova.instituicao ?? 'Não informada',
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
  return { id: conta.id, nome: conta.nome, tipo: conta.tipo };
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