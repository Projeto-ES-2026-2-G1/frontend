import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, FontFamily } from '../../constants/theme';

export type FilterChipOption<T extends string> = {
  key: T;
  label: string;
  count?: number;
};

export type FilterChipRowProps<T extends string> = {
  options: readonly FilterChipOption<T>[];
  value: T;
  onChange: (key: T) => void;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
};

export function FilterChipRow<T extends string>({
  options,
  value,
  onChange,
  style,
  contentContainerStyle,
}: FilterChipRowProps<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={style}
      contentContainerStyle={[styles.row, contentContainerStyle]}
    >
      {options.map((option) => {
        const active = option.key === value;
        const label =
          typeof option.count === 'number'
            ? `${option.label} (${option.count})`
            : option.label;
        return (
          <TouchableOpacity
            key={option.key}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onChange(option.key)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text
              style={[styles.chipText, active && styles.chipTextActive]}
              numberOfLines={1}
            >
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 8,
    alignItems: 'center',
  },
  chip: {
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.text,
  },
  chipTextActive: {
    fontFamily: FontFamily.bodyBold,
    color: colors.surface,
  },
});
