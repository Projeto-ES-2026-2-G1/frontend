import React from 'react';
import { useIsMobileWebViewport } from '@shared/hooks';
import { CashFlowScreenMobile } from './mobile/cash-flow-screen';
import { CashFlowScreen as CashFlowScreenWeb } from './web/cash-flow-screen';

export function CashFlowScreen() {
  const useMobileUi = useIsMobileWebViewport();
  return useMobileUi ? <CashFlowScreenMobile /> : <CashFlowScreenWeb />;
}

export default CashFlowScreen;
