import React, { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, FontFamily, radius } from '../../constants/theme';
import { BottomSheetModal } from './bottom-sheet-modal';
import { SearchBar } from './search-bar';

export type PickerOption<T extends string = string> = {
  value: T;
  label: string;
  subtitle?: string;
  badge?: string;
  rightText?: string;
  rightTextTone?: 'default' | 'success' | 'danger';
  icon?: keyof typeof Feather.glyphMap;
};

export type PickerSheetProps<T extends string = string> = {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  options: readonly PickerOption<T>[];
  selectedValue: T | null | undefined;
  onSelect: (value: T) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  footerAction?: {
    label: string;
    icon?: keyof typeof Feather.glyphMap;
    onPress: () => void;
  };
};

export function PickerSheet<T extends string = string>({
  visible,
  onClose,
  title,
  subtitle,
  options,
  selectedValue,
  onSelect,
  searchable = false,
  searchPlaceholder = 'Filtrar opções...',
  emptyMessage = 'Nenhuma opção disponível.',
  footerAction,
}: PickerSheetProps<T>) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!searchable || !q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.subtitle?.toLowerCase().includes(q) ||
        opt.badge?.toLowerCase().includes(q)
    );
  }, [options, query, searchable]);

  function handleClose() {
    setQuery('');
    onClose();
  }

  function handleSelect(value: T) {
    setQuery('');
    onSelect(value);
    onClose();
  }

  return (
    <BottomSheetModal
      visible={visible}
      onClose={handleClose}
      title={title}
      subtitle={subtitle}
      maxHeightRatio={0.82}
      footer={
        footerAction ? (
          <TouchableOpacity
            style={styles.footerButton}
            onPress={() => {
              handleClose();
              footerAction.onPress();
            }}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            {footerAction.icon ? (
              <Feather name={footerAction.icon} size={16} color={colors.primary} />
            ) : null}
            <Text style={styles.footerButtonText}>{footerAction.label}</Text>
          </TouchableOpacity>
        ) : undefined
      }
    >
      {searchable && options.length > 0 ? (
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder={searchPlaceholder}
          style={styles.searchBar}
        />
      ) : null}

      {filtered.length === 0 ? (
        <Text style={styles.emptyText}>{emptyMessage}</Text>
      ) : (
        <View style={styles.list}>
          {filtered.map((option) => {
            const active = option.value === selectedValue;
            const rightColor =
              option.rightTextTone === 'danger'
                ? colors.danger
                : option.rightTextTone === 'success'
                  ? colors.success
                  : colors.textMuted;

            return (
              <TouchableOpacity
                key={option.value}
                style={[styles.row, active && styles.rowActive]}
                onPress={() => handleSelect(option.value)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                {option.icon ? (
                  <View
                    style={[
                      styles.iconWrap,
                      active && styles.iconWrapActive,
                    ]}
                  >
                    <Feather
                      name={option.icon}
                      size={17}
                      color={active ? colors.surface : colors.primary}
                    />
                  </View>
                ) : null}

                <View style={styles.rowBody}>
                  <View style={styles.labelLine}>
                    <Text
                      style={[
                        styles.rowLabel,
                        active && styles.rowLabelActive,
                      ]}
                      numberOfLines={1}
                    >
                      {option.label}
                    </Text>
                    {option.badge ? (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>{option.badge}</Text>
                      </View>
                    ) : null}
                  </View>
                  {option.subtitle ? (
                    <Text style={styles.rowSubtitle} numberOfLines={1}>
                      {option.subtitle}
                    </Text>
                  ) : null}
                </View>

                {option.rightText ? (
                  <Text style={[styles.rightText, { color: rightColor }]}>
                    {option.rightText}
                  </Text>
                ) : null}

                <Feather
                  name={active ? 'check-circle' : 'circle'}
                  size={18}
                  color={active ? colors.primary : colors.border}
                />
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </BottomSheetModal>
  );
}

export type PickerTriggerProps = {
  label: string;
  valueText?: string | null;
  placeholder?: string;
  error?: string;
  helperText?: string;
  icon?: keyof typeof Feather.glyphMap;
  disabled?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

export function PickerTrigger({
  label,
  valueText,
  placeholder = 'Selecionar...',
  error,
  helperText,
  icon,
  disabled,
  onPress,
  style,
}: PickerTriggerProps) {
  const hasValue = Boolean(valueText && valueText.trim().length > 0);

  return (
    <View style={[styles.triggerField, style]}>
      <Text style={styles.triggerLabel}>{label}</Text>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        style={({ pressed }) => [
          styles.triggerBox,
          disabled && styles.triggerDisabled,
          !!error && styles.triggerError,
          pressed && !disabled && styles.triggerPressed,
        ]}
      >
        {icon ? (
          <Feather
            name={icon}
            size={17}
            color={hasValue ? colors.primary : colors.textMuted}
          />
        ) : null}
        <Text
          style={[
            styles.triggerValue,
            !hasValue && styles.triggerPlaceholder,
          ]}
          numberOfLines={1}
        >
          {hasValue ? valueText : placeholder}
        </Text>
        <Feather name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>
      {error ? (
        <Text style={styles.triggerErrorText}>{error}</Text>
      ) : helperText ? (
        <Text style={styles.triggerHelperText}>{helperText}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  searchBar: {
    marginBottom: 14,
  },
  list: {
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryTint,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.sm + 2,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: colors.primary,
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  labelLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 14,
    color: colors.text,
    flexShrink: 1,
  },
  rowLabelActive: {
    fontFamily: FontFamily.bodyBold,
    color: colors.primary,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primarySoft,
  },
  badgeText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 10,
    color: colors.primary,
  },
  rowSubtitle: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
  },
  rightText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
  },
  emptyText: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: 24,
  },
  footerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.primaryTint,
  },
  footerButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: colors.primary,
  },
  triggerField: {
    marginBottom: 18,
  },
  triggerLabel: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.primary,
    marginBottom: 8,
  },
  triggerBox: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
  },
  triggerDisabled: {
    backgroundColor: colors.track,
    opacity: 0.7,
  },
  triggerError: {
    borderColor: colors.danger,
    backgroundColor: colors.dangerTint,
  },
  triggerPressed: {
    opacity: 0.85,
  },
  triggerValue: {
    flex: 1,
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: colors.text,
  },
  triggerPlaceholder: {
    color: colors.placeholder,
  },
  triggerErrorText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.danger,
    marginTop: 6,
  },
  triggerHelperText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 6,
  },
});
