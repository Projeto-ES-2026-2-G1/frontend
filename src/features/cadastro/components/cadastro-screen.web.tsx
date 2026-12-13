import React from 'react';
import { useIsMobileWebViewport } from '@shared/hooks';
import { LoginScreen as LoginScreenWeb } from '@features/auth/components/web/login-screen';
import {
  CadastroScreenMobile,
  type CadastroScreenMobileProps,
} from './mobile/cadastro-screen';

export function CadastroScreen(props: CadastroScreenMobileProps) {
  const useMobileUi = useIsMobileWebViewport();
  return useMobileUi ? (
    <CadastroScreenMobile {...props} />
  ) : (
    <LoginScreenWeb initialCard="cadastro" />
  );
}

export default CadastroScreen;
export type { CadastroScreenMobileProps };
