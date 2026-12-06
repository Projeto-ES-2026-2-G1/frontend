import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, FontFamily, radius } from '@shared/constants';

type SelectFieldProps = {
  label: string;
  value?: string;
  placeholder?: string;
  error?: string;
  onPress: () => void;
};

export function SelectField({
  label,
  value,
  placeholder = 'Selecionar',
  error,
  onPress,
}: SelectFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        style={[styles.wrap, !!error && styles.wrapError]}
        onPress={onPress}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <Text style={[styles.value, !value && styles.placeholder]} numberOfLines={1}>
          {value || placeholder}
        </Text>
        <Feather name="chevron-down" size={20} color={colors.text} />
      </TouchableOpacity>
      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 20 },
  label: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.primary,
    marginBottom: 10,
  },
  wrap: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  wrapError: { borderColor: colors.danger, backgroundColor: colors.dangerTint },
  value: { flex: 1, fontFamily: FontFamily.body, fontSize: 14, color: colors.text },
  placeholder: { color: colors.placeholder },
  errorText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.danger,
    marginTop: 6,
  },
});