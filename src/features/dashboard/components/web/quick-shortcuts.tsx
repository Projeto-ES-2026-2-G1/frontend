import React from 'react';
import type { ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BrandColors, FontFamily } from '@shared';
import {
  AccountsIcon,
  CashFlowIcon,
  MinusIcon,
  PlusIcon,
  TransferIcon,
  type DashboardIconProps,
} from './icons';

type ShortcutKey = 'income' | 'expense' | 'transfer' | 'cashFlow';

interface Shortcut {
  key: ShortcutKey;
  label: string;
  Icon: ComponentType<DashboardIconProps>;
}

const SHORTCUTS: Shortcut[] = [
  { key: 'income', label: 'Nova receita', Icon: PlusIcon },
  { key: 'expense', label: 'Nova despesa', Icon: MinusIcon },
  { key: 'transfer', label: 'Registrar transferência', Icon: TransferIcon },
  { key: 'cashFlow', label: 'Fluxo de caixa', Icon: CashFlowIcon },
];

export interface QuickShortcutsProps {
  /** Colunas por linha do resumo (3 ≥ 1100px, 2 > 800px, 1 ≤ 800px). */
  columns: 1 | 2 | 3;
  onPressNewIncome?: () => void;
  onPressNewExpense?: () => void;
  onPressNewTransfer?: () => void;
  onPressCashFlow?: () => void;
}

/**
 * Seção "Atalhos rápidos" do dashboard (`.atalhos` no dashboard.css).
 */
export function QuickShortcuts({
  columns,
  onPressNewIncome,
  onPressNewExpense,
  onPressNewTransfer,
  onPressCashFlow,
}: QuickShortcutsProps) {
  // O site usa 4 colunas no desktop (e menos nas telas pequenas).
  const perRow = columns === 3 ? 4 : columns;

  const rows: Shortcut[][] = [];
  for (let index = 0; index < SHORTCUTS.length; index += perRow) {
    rows.push(SHORTCUTS.slice(index, index + perRow));
  }

  function handlePressShortcut(key: ShortcutKey) {
    if (key === 'income') {
      onPressNewIncome?.();
    } else if (key === 'expense') {
      onPressNewExpense?.();
    } else if (key === 'transfer') {
      onPressNewTransfer?.();
    } else if (key === 'cashFlow') {
      if (onPressCashFlow) {
        onPressCashFlow();
      } else {
        router.push('/fluxo-de-caixa');
      }
    }
  }

  return (
    <View>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Atalhos rápidos</Text>

        <Pressable
          style={({ pressed }) => [
            styles.accountsShortcut,
            pressed && styles.accountsShortcutPressed,
          ]}
          accessibilityRole="link"
          accessibilityLabel="Gerenciar contas financeiras"
          onPress={() => router.push('/contas')}
        >
          <AccountsIcon size={16} color={BrandColors.darkGreen} />
          <Text style={styles.accountsShortcutText}>Gerenciar contas</Text>
        </Pressable>
      </View>

      <View style={styles.grid}>
        {rows.map((row) => (
          <View key={row.map(({ label }) => label).join('|')} style={styles.row}>
            {row.map(({ key, label, Icon }) => (
              <Pressable
                key={key}
                style={({ pressed }) => [
                  styles.shortcut,
                  pressed && styles.shortcutPressed,
                ]}
                accessibilityRole="button"
                onPress={() => handlePressShortcut(key)}
              >
                <View style={styles.iconTile}>
                  <Icon size={22} color={BrandColors.darkGreen} />
                </View>
                <Text numberOfLines={1} style={styles.shortcutText}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  sectionTitle: {
    fontFamily: FontFamily.title,
    fontSize: 19,
    lineHeight: 19 * 1.3,
  },
  accountsShortcut: {
    height: 36,
    paddingHorizontal: 13,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: BrandColors.white,
  },
  accountsShortcutPressed: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: '#F4F8F2',
  },
  accountsShortcutText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.darkGreen,
  },
  // .atalhos__lista
  grid: {
    gap: 15,
  },
  row: {
    flexDirection: 'row',
    gap: 15,
  },
  shortcut: {
    flex: 1,
    minWidth: 0,
    height: 72,
    paddingHorizontal: 17,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 14,
    backgroundColor: BrandColors.white,
  },
  shortcutPressed: {
    // Equivalente ao `.atalho:hover`.
    boxShadow: '0 0 0 2px #97BF8A',
  },
  iconTile: {
    width: 42,
    height: 42,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: BrandColors.lightGreen,
  },
  shortcutText: {
    flex: 1,
    minWidth: 0,
    fontFamily: FontFamily.bodyBold,
    fontSize: 15,
    color: BrandColors.text,
    textAlign: 'left',
  },
});
