import React from 'react';
import { useIsMobileWebViewport } from '@shared/hooks';
import { CategoryOnboardingScreenMobile } from './mobile/category-onboarding-screen';
import { CategoryOnboardingScreen as CategoryOnboardingScreenWeb } from './web/category-onboarding-screen';

export function CategoryOnboardingScreen() {
  const useMobileUi = useIsMobileWebViewport();
  return useMobileUi ? (
    <CategoryOnboardingScreenMobile />
  ) : (
    <CategoryOnboardingScreenWeb />
  );
}

export default CategoryOnboardingScreen;
