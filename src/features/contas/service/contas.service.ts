import { createEmptyCashFlow } from '@features/dashboard/service/dashboard.service';
import type { MonthlyCashFlow } from '@features/dashboard/types/overview';
import type { Conta, ContaDetalhe } from '../types/contas';

export async function fetchContas(): Promise<Conta[]> {
  return [];
}

export async function fetchContaDetalhe(id: string): Promise<ContaDetalhe | null> {
  void id;
  return null;
}

export async function fetchContaCashFlow(
  id: string,
  months: number,
): Promise<MonthlyCashFlow[]> {
  void id;
  return createEmptyCashFlow(months);
}