import React from 'react';
import { useIsDevMobileWebPreview } from '@shared/hooks';
import { LoginScreenMobile } from './mobile/login-screen';
import {
  LoginScreen as LoginScreenWeb,
  type LoginScreenProps,
} from './web/login-screen';

export function LoginScreen(props: LoginScreenProps) {
  const useMobileUi = useIsDevMobileWebPreview();
  return useMobileUi ? <LoginScreenMobile /> : <LoginScreenWeb {...props} />;
}

export default LoginScreen;
