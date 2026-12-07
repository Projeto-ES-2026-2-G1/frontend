import React from 'react';
import { Redirect, router } from 'expo-router';
import { isLoggedIn } from '@features/auth';
import { ContasScreen } from '@features/contas';

/**
 * Tela mobile de gestão de contas financeiras (F4.5), conectada à rota `/contas`.
 */
export function AccountsScreenMobile() {
  if (!isLoggedIn()) {
    return <Redirect href="/login" />;
  }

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
