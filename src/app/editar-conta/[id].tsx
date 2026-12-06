import { router, useLocalSearchParams } from 'expo-router';
import { EditarContaScreen } from '@features/contas';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/contas');
}

export default function EditarContaRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditarContaScreen contaId={id} onBack={goBack} onSuccess={goBack} />;
}