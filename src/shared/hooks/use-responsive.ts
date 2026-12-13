import { useSyncExternalStore } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { Breakpoints } from '../constants/theme';

export interface ResponsiveLayout {
  /** Largura atual da janela/tela, em px. */
  width: number;
  /** Altura atual da janela/tela, em px. */
  height: number;
  /** Quantidade de colunas do resumo e dos atalhos (igual às media queries). */
  columns: 1 | 2 | 3;
  /** Até 600px: viewport compacto equivalente a um celular. */
  isMobileViewport: boolean;
  /** Até 1100px: as linhas de cartões empilham verticalmente. */
  isCardsStacked: boolean;
  /** Até 800px: o menu lateral vira uma faixa horizontal no topo. */
  isMenuInline: boolean;
  /** Até 900px: os painéis do login empilham verticalmente. */
  isLoginStacked: boolean;
}

/**
 * Espelha as media queries do site original usando a largura da janela.
 */
export function useResponsive(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();

  const columns: ResponsiveLayout['columns'] =
    width > Breakpoints.dashboardMedium
      ? 3
      : width > Breakpoints.dashboardCompact
        ? 2
        : 1;

  return {
    width,
    height,
    columns,
    isMobileViewport: width > 0 && width <= Breakpoints.mobileViewport,
    isCardsStacked: width <= Breakpoints.dashboardMedium,
    isMenuInline: width <= Breakpoints.dashboardCompact,
    isLoginStacked: width <= Breakpoints.loginStacked,
  };
}

const emptySubscribe = () => () => {};
const getClientHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

function useIsHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    getClientHydratedSnapshot,
    getServerHydratedSnapshot
  );
}

/**
 * Na Web, alterna para os componentes Mobile quando a janela está em largura
 * de celular (<= 600px), aguardando a hidratação inicial para evitar
 * divergência com o HTML estático pré-renderizado no servidor.
 */
export function useIsMobileWebViewport(): boolean {
  const isHydrated = useIsHydrated();
  const { isMobileViewport } = useResponsive();
  return Platform.OS === 'web' && isHydrated && isMobileViewport;
}
