import React from 'react';
import { useIsMobileWebViewport } from '@shared/hooks';
import { CompaniesScreenMobile } from './mobile/companies-screen';
import { CompaniesScreen as CompaniesScreenWeb } from './web/companies-screen';

export function CompaniesScreen() {
  const useMobileUi = useIsMobileWebViewport();
  return useMobileUi ? <CompaniesScreenMobile /> : <CompaniesScreenWeb />;
}

export default CompaniesScreen;
