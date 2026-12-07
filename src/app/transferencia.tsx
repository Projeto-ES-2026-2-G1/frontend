import { Redirect } from 'expo-router';
import { isLoggedIn } from '@features/auth/service/auth-session';
import { TransferScreen } from '@features/transactions/components/mobile/transfer-screen';

export default function TransferenciaRoute() {
  return isLoggedIn() ? <TransferScreen /> : <Redirect href="/login" />;
}
