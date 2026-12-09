import React from 'react';
import { useIsDevMobileWebPreview } from '@shared/hooks';
import { ResetPasswordScreen as ResetPasswordScreenMobile } from './mobile/reset-password-screen';
import { LoginScreen } from './web/login-screen';

export function ResetPasswordScreen() {
  const useMobileUi = useIsDevMobileWebPreview();
  return useMobileUi ? (
    <ResetPasswordScreenMobile />
  ) : (
    <LoginScreen initialCard="redefinir" />
  );
}

export default ResetPasswordScreen;
