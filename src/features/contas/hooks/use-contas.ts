import { useQuery } from '@tanstack/react-query';
import { fetchContas } from '../service/contas.service';

export function useContas() {
  return useQuery({ queryKey: ['contas'], queryFn: fetchContas });
}