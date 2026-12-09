import React from 'react';
import { useIsDevMobileWebPreview } from '@shared/hooks';
import { CashFlowScreenMobile } from './mobile/cash-flow-screen';
import { CashFlowScreen as CashFlowScreenWeb } from './web/cash-flow-screen';

export function CashFlowScreen() {
  const useMobileUi = useIsDevMobileWebPreview();
  return useMobileUi ? <CashFlowScreenMobile /> : <CashFlowScreenWeb />;
}

export default CashFlowScreen;
