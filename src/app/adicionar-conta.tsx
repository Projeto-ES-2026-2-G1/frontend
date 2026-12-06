import { router } from 'expo-router';
import { AdicionarContaScreen } from '@features/contas';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/contas');
}

export default function AdicionarContaRoute() {
  return <AdicionarContaScreen onBack={goBack} onSuccess={goBack} />;
}