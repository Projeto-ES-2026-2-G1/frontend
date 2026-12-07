import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BrandColors, FontFamily } from '@shared';

export interface IndicatorCardProps {
  label: string;
  value: string;
  note: string;
  /** `.indicador--escuro` e `.indicador--claro` do dashboard.css. */
  variant?: 'default' | 'dark' | 'light';
  /** Ação opcional ao clicar no cartão (ex.: abrir `/contas` a partir de "Saldo atual"). */
  onPress?: () => void;
  actionLabel?: string;
}

/**
 * Cartão de indicador do resumo (`.indicador`).
 * Tipografia e cores transcritas do dashboard.css — sem mudanças visuais.
 */
export function IndicatorCard({
  label,
  value,
  note,
  variant = 'default',
  onPress,
  actionLabel,
}: IndicatorCardProps) {
  const palette = VARIANTS[variant];

  const content = (
    <>
      <View style={styles.headerRow}>
        <Text style={[styles.label, { color: palette.muted }]}>{label}</Text>
        {actionLabel ? (
          <Text style={[styles.actionLabel, { color: palette.value }]}>{actionLabel}</Text>
        ) : null}
      </View>
      <Text style={[styles.value, { color: palette.value }]}>{value}</Text>
      <Text style={[styles.note, { color: palette.muted }]}>{note}</Text>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: palette.background },
          pressed && styles.cardPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}. ${actionLabel ?? note}`}
        onPress={onPress}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View style={[styles.card, { backgroundColor: palette.background }]}>{content}</View>
  );
}

const VARIANTS: Record<
  Exclude<IndicatorCardProps['variant'], undefined>,
  { background: string; value: string; muted: string }
> = {
  default: {
    background: BrandColors.white,
    value: BrandColors.text,
    muted: BrandColors.textSoft,
  },
  dark: {
    background: BrandColors.darkGreen,
    value: BrandColors.white,
    muted: 'rgba(232, 234, 229, 0.85)',
  },
  light: {
    background: BrandColors.lightGreen,
    value: BrandColors.text,
    muted: 'rgba(14, 42, 32, 0.78)',
  },
};

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    minHeight: 132,
    padding: 21,
    borderRadius: 18,
    gap: 9,
    alignSelf: 'stretch',
    justifyContent: 'flex-start',
  },
  cardPressed: {
    opacity: 0.92,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    fontFamily: FontFamily.body,
    fontSize: 14,
  },
  actionLabel: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  value: {
    fontFamily: FontFamily.title,
    fontSize: 29,
    lineHeight: 29 * 1.25,
  },
  note: {
    fontFamily: FontFamily.body,
    fontSize: 13,
  },
});
