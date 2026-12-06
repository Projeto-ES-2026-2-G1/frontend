import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CashFlowPeriod } from '@features/dashboard/types/overview';
import {
  createConta,
  deleteConta,
  fetchContaCashFlow,
  fetchContaDetalhe,
  fetchContas,
  updateConta,
} from '../service/contas.service';
import type { ContaEdicao } from '../types/contas';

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

export function useCreateConta() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createConta,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contas'] }),
  });
}

export function useUpdateConta(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dados: ContaEdicao) => updateConta(id, dados),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contas'] }),
  });
}

export function useDeleteConta() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteConta,
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: ['contas', id] });
      return queryClient.invalidateQueries({ queryKey: ['contas'] });
    },
  });
}