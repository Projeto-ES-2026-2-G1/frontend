import { router } from 'expo-router';
import { DashboardScreen } from '@features/dashboard';

const QUICK_ACTION_ROUTES = {
  despesa: '/registrar-despesa',
  receita: '/registrar-receita',
  transferencia: '/transferencia',
} as const;

export default function DashboardRoute() {
  return (
    <DashboardScreen
      onQuickAction={(action) => router.push(QUICK_ACTION_ROUTES[action])}
    />
  );
}