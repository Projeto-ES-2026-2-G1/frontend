import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, FontFamily, radius } from '../../constants/theme';

export type FeedbackBannerVariant = 'success' | 'error' | 'warning' | 'info';

export type FeedbackBannerProps = {
  variant: FeedbackBannerVariant;
  title?: string;
  message: string;
  onDismiss?: () => void;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
};

const VARIANT_CONFIG: Record<
  FeedbackBannerVariant,
  {
    bg: string;
    border: string;
    fg: string;
    icon: keyof typeof Feather.glyphMap;
  }
> = {
  success: {
    bg: colors.primaryTint,
    border: '#B7D8AE',
    fg: colors.success,
    icon: 'check-circle',
  },
  error: {
    bg: colors.dangerTint,
    border: '#F2B8B3',
    fg: colors.danger,
    icon: 'alert-circle',
  },
  warning: {
    bg: '#FEF3C7',
    border: '#F5D08A',
    fg: '#92400E',
    icon: 'alert-triangle',
  },
  info: {
    bg: '#E6F0EC',
    border: '#BCD2C8',
    fg: colors.primary,
    icon: 'info',
  },
};

export function FeedbackBanner({
  variant,
  title,
  message,
  onDismiss,
  actionLabel,
  onAction,
  style,
}: FeedbackBannerProps) {
  const cfg = VARIANT_CONFIG[variant];

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: cfg.bg, borderColor: cfg.border },
        style,
      ]}
      accessibilityRole="alert"
    >
      <Feather name={cfg.icon} size={18} color={cfg.fg} style={styles.icon} />

      <View style={styles.content}>
        {title ? (
          <Text style={[styles.title, { color: cfg.fg }]}>{title}</Text>
        ) : null}
        <Text style={[styles.message, { color: cfg.fg }]}>{message}</Text>
        {actionLabel && onAction ? (
          <TouchableOpacity
            style={styles.actionButton}
            onPress={onAction}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Text style={[styles.actionLabel, { color: cfg.fg }]}>
              {actionLabel}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {onDismiss ? (
        <TouchableOpacity
          onPress={onDismiss}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Fechar aviso"
        >
          <Feather name="x" size={16} color={cfg.fg} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  icon: {
    marginTop: 1,
  },
  content: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
  },
  message: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
  },
  actionButton: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingVertical: 4,
  },
  actionLabel: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
});
