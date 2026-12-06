import { ActivityIndicator } from 'react-native';
import { Redirect } from 'expo-router';
import { colors } from '@shared/constants';
import { isLoggedIn } from '@features/auth/service';
import { useCategories } from '@features/categories/context';
import { DashboardScreenMobile, type DashboardScreenMobileProps } from './mobile/dashboard-screen';

export function DashboardScreen(props: DashboardScreenMobileProps) {
  const { hasCompletedInitialSelection, isLoading, error } = useCategories();
  if (!isLoggedIn()) return <Redirect href="/login" />;
  if (isLoading) return <ActivityIndicator color={colors.primary} />;
  if (!error && !hasCompletedInitialSelection) return <Redirect href="/selecao-categorias" />;
  return <DashboardScreenMobile {...props} />;
}

export default DashboardScreen;
