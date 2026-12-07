import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createLancamento, fetchCategorias } from '../service/lancamentos.service';

export function useCategorias() {
  return useQuery({ queryKey: ['categorias'], queryFn: fetchCategorias });
}

export function useCreateLancamento() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createLancamento,
    // Um lançamento novo muda o resumo do dashboard e o saldo das contas.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['contas'] }),
      ]),
  });
}