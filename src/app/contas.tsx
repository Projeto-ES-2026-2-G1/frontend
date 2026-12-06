import { router } from 'expo-router';
import { ContasScreen } from '@features/contas';

export default function ContasRoute() {
  return (
    <ContasScreen
      onVisualizar={(conta) =>
        router.push({ pathname: '/conta/[id]', params: { id: conta.id } })
      }
      onEditar={(conta) =>
        router.push({ pathname: '/editar-conta/[id]', params: { id: conta.id } })
      }
      onCriar={() => router.push('/adicionar-conta')}
    />
  );
}
