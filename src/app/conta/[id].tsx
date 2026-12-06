import { useLocalSearchParams } from 'expo-router';
import { ContaDetalheScreen } from '@features/contas';

export default function ContaDetalheRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ContaDetalheScreen contaId={id} />;
}