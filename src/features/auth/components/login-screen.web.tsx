import React from 'react';
import { useIsMobileWebViewport } from '@shared/hooks';
import { LoginScreenMobile } from './mobile/login-screen';
import {
  LoginScreen as LoginScreenWeb,
  type LoginScreenProps,
} from './web/login-screen';

export function LoginScreen(props: LoginScreenProps) {
  const useMobileUi = useIsMobileWebViewport();
  return useMobileUi ? <LoginScreenMobile /> : <LoginScreenWeb {...props} />;
}

export default LoginScreen;
