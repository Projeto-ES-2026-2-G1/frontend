import { Redirect, router } from 'expo-router';
import { isLoggedIn } from '@features/auth/service/auth-session';
import { MovimentoScreen } from '@features/lancamentos';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/dashboard');
}

export default function RegistrarReceitaRoute() {
  if (!isLoggedIn()) return <Redirect href="/login" />;
  return <MovimentoScreen tipo="receita" onBack={goBack} onSuccess={goBack} />;
}
