import React from 'react';
import { useIsMobileWebViewport } from '@shared/hooks';
import { AccountsScreenMobile } from './mobile/accounts-screen';
import { AccountsScreen as AccountsScreenWeb } from './web/accounts-screen';

export function AccountsScreen() {
  const useMobileUi = useIsMobileWebViewport();
  return useMobileUi ? <AccountsScreenMobile /> : <AccountsScreenWeb />;
}

export default AccountsScreen;
