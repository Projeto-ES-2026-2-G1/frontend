import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, FontFamily, radius } from '../../constants/theme';

export type PrimaryButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'danger'
  | 'danger-outline'
  | 'ghost';

export type PrimaryButtonSize = 'sm' | 'md';

export type PrimaryButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: PrimaryButtonVariant;
  size?: PrimaryButtonSize;
  icon?: keyof typeof Feather.glyphMap;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
};

const VARIANT_BG: Record<PrimaryButtonVariant, string> = {
  primary: colors.primary,
  secondary: colors.primaryTint,
  outline: colors.surface,
  danger: colors.danger,
  'danger-outline': colors.dangerTint,
  ghost: 'transparent',
};

const VARIANT_FG: Record<PrimaryButtonVariant, string> = {
  primary: colors.surface,
  secondary: colors.primary,
  outline: colors.primary,
  danger: colors.surface,
  'danger-outline': colors.danger,
  ghost: colors.primary,
};

export function PrimaryButton({
  title,
  onPress,
  disabled,
  loading,
  variant = 'primary',
  size = 'md',
  icon,
  style,
  textStyle,
}: PrimaryButtonProps) {
  const inactive = disabled || loading;
  const fg = VARIANT_FG[variant];
  const isSmall = size === 'sm';

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        isSmall && styles.buttonSm,
        { backgroundColor: VARIANT_BG[variant] },
        variant === 'outline' && styles.outline,
        variant === 'danger-outline' && styles.dangerOutline,
        disabled && !loading && styles.disabled,
        pressed && !inactive && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size={isSmall ? 'small' : undefined} />
      ) : (
        <>
          {icon ? (
            <Feather
              name={icon}
              size={isSmall ? 15 : 17}
              color={fg}
              style={styles.icon}
            />
          ) : null}
          <Text
            style={[
              styles.text,
              isSmall && styles.textSm,
              { color: fg },
              textStyle,
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 54,
    paddingHorizontal: 18,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonSm: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.sm + 2,
  },
  outline: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  dangerOutline: {
    borderWidth: 1,
    borderColor: '#F2B8B3',
  },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.85 },
  icon: { marginRight: 8 },
  text: { fontFamily: FontFamily.bodyBold, fontSize: 15 },
  textSm: { fontSize: 13 },
});
