import React from 'react';
import { useIsMobileWebViewport } from '@shared/hooks';
import { DashboardScreenMobile } from './mobile/dashboard-screen';
import { DashboardScreen as DashboardScreenWeb } from './web/dashboard-screen';

export function DashboardScreen() {
  const useMobileUi = useIsMobileWebViewport();
  return useMobileUi ? <DashboardScreenMobile /> : <DashboardScreenWeb />;
}

export default DashboardScreen;
