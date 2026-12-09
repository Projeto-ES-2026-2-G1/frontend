import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, FontFamily } from '../../constants/theme';

export type MobileTabKey = 'inicio' | 'mov' | 'rel' | 'perfil';

const TABS: readonly {
  key: MobileTabKey;
  label: string;
  icon: keyof typeof Feather.glyphMap;
}[] = [
  { key: 'inicio', label: 'Início', icon: 'home' },
  { key: 'mov', label: 'Fluxo de caixa', icon: 'clock' },
  { key: 'rel', label: 'Relatórios', icon: 'trending-up' },
  { key: 'perfil', label: 'Perfil', icon: 'user' },
] as const;

export type MobileBottomTabBarProps = {
  active?: MobileTabKey;
  onChange?: (key: MobileTabKey) => void;
};

export function MobileBottomTabBar({
  active,
  onChange,
}: MobileBottomTabBarProps) {
  return (
    <SafeAreaView edges={['bottom']} style={styles.tabBar}>
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tab}
            onPress={() => onChange?.(tab.key)}
            activeOpacity={0.75}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
          >
            <View
              style={[
                styles.tabIcon,
                isActive && { backgroundColor: colors.primaryTint },
              ]}
            >
              <Feather
                name={tab.icon}
                size={20}
                color={isActive ? colors.primary : colors.textMuted}
              />
            </View>
            <Text
              style={[
                styles.tabLabel,
                isActive && styles.tabLabelActive,
              ]}
              numberOfLines={1}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    paddingBottom: 6,
  },
  tab: { flex: 1, alignItems: 'center', paddingHorizontal: 2 },
  tabIcon: {
    width: 44,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  tabLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 10,
    color: colors.textMuted,
  },
  tabLabelActive: {
    fontFamily: FontFamily.bodyBold,
    color: colors.primary,
  },
});
