import { router } from 'expo-router';
import { MovimentoScreen } from '@features/lancamentos';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/dashboard');
}

export default function RegistrarDespesaRoute() {
  return <MovimentoScreen tipo="despesa" onBack={goBack} onSuccess={goBack} />;
}