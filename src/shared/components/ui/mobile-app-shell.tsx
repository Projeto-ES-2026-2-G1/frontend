import React, { useEffect, useState, type ReactNode } from 'react';
import {
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, FontFamily, radius } from '../../constants/theme';
import { Logo } from '../logo';
import { LogoText } from '../logo-text';
import { MobileBottomTabBar, type MobileTabKey } from './mobile-bottom-tab-bar';
import { SideDrawer, type DrawerSection } from './side-drawer';

export type MobileDrawerKey =
  | 'inicio'
  | 'fluxo-de-caixa'
  | 'empresas'
  | 'contas'
  | 'categorias';

export const MOBILE_DRAWER_SECTIONS: DrawerSection[] = [
  {
    items: [
      { key: 'inicio', label: 'Início', icon: 'home' },
      { key: 'fluxo-de-caixa', label: 'Fluxo de caixa', icon: 'clock' },
    ],
  },
  {
    title: 'Gerenciamento',
    items: [
      { key: 'empresas', label: 'Empresas', icon: 'briefcase' },
      { key: 'contas', label: 'Contas', icon: 'credit-card' },
      { key: 'categorias', label: 'Categorias', icon: 'tag' },
    ],
  },
];

const DRAWER_ROUTES: Record<MobileDrawerKey, Href> = {
  inicio: '/dashboard',
  'fluxo-de-caixa': '/fluxo-de-caixa',
  empresas: '/empresas',
  contas: '/contas',
  categorias: '/categorias',
};

const SOON_TAB_LABELS: Partial<Record<MobileTabKey, string>> = {
  rel: 'Relatórios estará disponível em breve.',
  perfil: 'Perfil estará disponível em breve.',
};

export type MobileAppShellProps = {
  activeDrawerKey: MobileDrawerKey;
  activeTab?: MobileTabKey;
  title?: string;
  subtitle?: string;
  headerRight?: ReactNode;
  /** Oculta o cabeçalho padrão quando a tela renderiza seu próprio header (ex.: Dashboard). */
  hideHeader?: boolean;
  showBottomTabs?: boolean;
  activeCompanyName?: string | null;
  drawerOpen?: boolean;
  onDrawerOpenChange?: (open: boolean) => void;
  onSelectDrawerItem?: (key: MobileDrawerKey) => void;
  onSelectTab?: (tab: MobileTabKey) => void;
  onLogout?: () => void;
  children: ReactNode;
};

export function MobileAppShell({
  activeDrawerKey,
  activeTab,
  title,
  subtitle,
  headerRight,
  hideHeader = false,
  showBottomTabs = true,
  activeCompanyName,
  drawerOpen: controlledDrawerOpen,
  onDrawerOpenChange,
  onSelectDrawerItem,
  onSelectTab,
  onLogout,
  children,
}: MobileAppShellProps) {
  const [internalDrawerOpen, setInternalDrawerOpen] = useState(false);
  const [comingSoonMessage, setComingSoonMessage] = useState<string | null>(null);

  const isDrawerControlled = controlledDrawerOpen !== undefined;
  const drawerVisible = isDrawerControlled
    ? controlledDrawerOpen
    : internalDrawerOpen;

  function setDrawerVisible(next: boolean) {
    if (!isDrawerControlled) {
      setInternalDrawerOpen(next);
    }
    onDrawerOpenChange?.(next);
  }

  useEffect(() => {
    if (!comingSoonMessage) return;
    const timer = setTimeout(() => setComingSoonMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [comingSoonMessage]);

  function handleSelectDrawer(rawKey: string) {
    const key = rawKey as MobileDrawerKey;
    setDrawerVisible(false);

    if (onSelectDrawerItem) {
      onSelectDrawerItem(key);
      return;
    }

    if (key === activeDrawerKey) return;
    const target = DRAWER_ROUTES[key];
    if (!target) return;

    if (key === 'inicio') {
      router.replace(target);
    } else {
      router.push(target);
    }
  }

  function handleSelectTab(tab: MobileTabKey) {
    if (onSelectTab) {
      onSelectTab(tab);
      return;
    }

    if (tab === 'inicio') {
      if (activeDrawerKey !== 'inicio') {
        router.replace('/dashboard');
      }
      return;
    }

    if (tab === 'mov') {
      if (activeDrawerKey !== 'fluxo-de-caixa') {
        router.push('/fluxo-de-caixa');
      }
      return;
    }

    const notice = SOON_TAB_LABELS[tab];
    if (notice) {
      setComingSoonMessage(notice);
    }
  }

  function handleLogoutPress() {
    setDrawerVisible(false);
    onLogout?.();
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <StatusBar barStyle="dark-content" />

      {!hideHeader ? (
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => setDrawerVisible(true)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Abrir menu de navegação"
          >
            <Feather name="menu" size={20} color={colors.primary} />
          </TouchableOpacity>

          <View style={styles.headerText}>
            {title ? (
              <Text style={styles.headerTitle} numberOfLines={1}>
                {title}
              </Text>
            ) : null}
            {subtitle ? (
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>

          {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
        </View>
      ) : null}

      <View style={styles.body}>{children}</View>

      {comingSoonMessage ? (
        <View style={styles.toastWrap} pointerEvents="box-none">
          <TouchableOpacity
            style={styles.toast}
            onPress={() => setComingSoonMessage(null)}
            activeOpacity={0.9}
            accessibilityRole="alert"
          >
            <Feather name="info" size={15} color={colors.surface} />
            <Text style={styles.toastText}>{comingSoonMessage}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {showBottomTabs ? (
        <MobileBottomTabBar active={activeTab} onChange={handleSelectTab} />
      ) : null}

      <SideDrawer
        visible={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        sections={MOBILE_DRAWER_SECTIONS}
        activeKey={activeDrawerKey}
        onSelectItem={handleSelectDrawer}
        header={
          <View style={styles.drawerHeader}>
            <View style={styles.drawerBrand}>
              <Logo size={34} />
              <LogoText size={22} />
            </View>
            {activeCompanyName ? (
              <View style={styles.companyPill}>
                <Feather name="briefcase" size={12} color={colors.primary} />
                <Text style={styles.companyPillText} numberOfLines={1}>
                  {activeCompanyName}
                </Text>
              </View>
            ) : null}
          </View>
        }
        footer={
          onLogout ? (
            <TouchableOpacity
              style={styles.logoutButton}
              onPress={handleLogoutPress}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <Feather name="log-out" size={18} color={colors.primary} />
              <Text style={styles.logoutText}>Sair</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: 1,
  },
  headerTitle: {
    fontFamily: FontFamily.title,
    fontSize: 21,
    color: colors.primary,
  },
  headerSubtitle: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  body: {
    flex: 1,
  },
  toastWrap: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 84,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  toastText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.surface,
  },
  drawerHeader: {
    gap: 10,
  },
  drawerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  companyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryTint,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    maxWidth: '100%',
  },
  companyPillText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.primary,
    flexShrink: 1,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
  },
  logoutText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 15,
    color: colors.primary,
  },
});
