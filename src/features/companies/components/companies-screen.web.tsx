import React from 'react';
import { useIsDevMobileWebPreview } from '@shared/hooks';
import { CompaniesScreenMobile } from './mobile/companies-screen';
import { CompaniesScreen as CompaniesScreenWeb } from './web/companies-screen';

export function CompaniesScreen() {
  const useMobileUi = useIsDevMobileWebPreview();
  return useMobileUi ? <CompaniesScreenMobile /> : <CompaniesScreenWeb />;
}

export default CompaniesScreen;
