import { useQuery } from '@tanstack/react-query';
import type { CashFlowPeriod } from '@features/dashboard/types/overview';
import {
  fetchContaCashFlow,
  fetchContaDetalhe,
  fetchContas,
} from '../service/contas.service';

export function useContas() {
  return useQuery({ queryKey: ['contas'], queryFn: fetchContas });
}

export function useContaDetalhe(id: string) {
  return useQuery({
    queryKey: ['contas', id],
    queryFn: () => fetchContaDetalhe(id),
  });
}

export function useContaCashFlow(id: string, months: CashFlowPeriod) {
  return useQuery({
    queryKey: ['contas', id, 'cash-flow', months],
    queryFn: () => fetchContaCashFlow(id, months),
  });
}