import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors } from '@shared/constants';
import { SideDrawer, type DrawerSection } from './ui/side-drawer';

export type AppDrawerKey = 'inicio' | 'empresas' | 'contas' | 'categorias';

const SECTIONS: DrawerSection[] = [
  { items: [{ key: 'inicio', label: 'Início', icon: 'home' }] },
  {
    title: 'Gerenciamento',
    items: [
      { key: 'empresas', label: 'Empresas', icon: 'briefcase' },
      { key: 'contas', label: 'Contas', icon: 'credit-card' },
      { key: 'categorias', label: 'Categorias', icon: 'tag' },
    ],
  },
];

function navigateTo(key: string) {
  switch (key) {
    case 'inicio':
      router.dismissTo('/dashboard');
      break;
    case 'empresas':
      router.push('/empresas');
      break;
    case 'categorias':
      router.push('/categorias');
      break;
    case 'contas':
      router.push('/contas');
      break;
    default:
      break;
  }
}

type AppDrawerProps = {
  visible: boolean;
  onClose: () => void;
  activeKey: AppDrawerKey;
  onLogout: () => void;
};

export function AppDrawer({ visible, onClose, activeKey, onLogout }: AppDrawerProps) {
  return (
    <SideDrawer
      visible={visible}
      onClose={onClose}
      sections={SECTIONS}
      activeKey={activeKey}
      onSelectItem={(key) => {
        if (key !== activeKey) navigateTo(key);
      }}
      footer={
        <TouchableOpacity
          style={styles.logout}
          onPress={onLogout}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <Feather name="log-out" size={18} color={colors.primary} />
          <Text style={styles.logoutText}>Sair</Text>
        </TouchableOpacity>
      }
    />
  );
}

const styles = StyleSheet.create({
  logout: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoutText: { fontSize: 14, fontWeight: '700', color: colors.primary },
});