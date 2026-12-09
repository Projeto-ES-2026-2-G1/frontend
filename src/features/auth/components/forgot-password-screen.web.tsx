import React from 'react';
import { useIsDevMobileWebPreview } from '@shared/hooks';
import { ForgotPasswordScreen as ForgotPasswordScreenMobile } from './mobile/forgot-password-screen';
import { LoginScreen } from './web/login-screen';

export function ForgotPasswordScreen() {
  const useMobileUi = useIsDevMobileWebPreview();
  return useMobileUi ? (
    <ForgotPasswordScreenMobile />
  ) : (
    <LoginScreen initialCard="recuperar" />
  );
}

export default ForgotPasswordScreen;
