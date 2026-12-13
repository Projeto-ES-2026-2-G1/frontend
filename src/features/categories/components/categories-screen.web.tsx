import React from 'react';
import { useIsMobileWebViewport } from '@shared/hooks';
import { CategoriesScreenMobile } from './mobile/categories-screen';
import { CategoriesScreen as CategoriesScreenWeb } from './web/categories-screen';

export function CategoriesScreen() {
  const useMobileUi = useIsMobileWebViewport();
  return useMobileUi ? <CategoriesScreenMobile /> : <CategoriesScreenWeb />;
}

export default CategoriesScreen;
