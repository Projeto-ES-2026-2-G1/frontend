import React, { forwardRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { colors, FontFamily, radius } from '../../constants/theme';

export type TextFieldProps = TextInputProps & {
  label: string;
  error?: string;
  helperText?: string;
  /** Prefixo fixo à esquerda do campo (ex.: "R$"). */
  prefix?: string;
  /** Exibe contador `atual/maxLength` ao lado do rótulo quando `maxLength` está definido. */
  showCharCount?: boolean;
  /** Elemento extra à direita do input (ex.: chip "Hoje"). */
  rightAccessory?: ReactNode;
  /** Campos de senha: esconde o texto e mostra o botão Mostrar/Ocultar. */
  secureToggle?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
};

export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
  {
    label,
    error,
    helperText,
    prefix,
    showCharCount,
    rightAccessory,
    secureToggle,
    containerStyle,
    style,
    multiline,
    maxLength,
    value,
    editable = true,
    onFocus,
    onBlur,
    ...inputProps
  },
  ref
) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  const charCount = typeof value === 'string' ? value.length : 0;

  return (
    <View style={[styles.field, containerStyle]}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {showCharCount && typeof maxLength === 'number' ? (
          <Text style={styles.charCount}>
            {charCount}/{maxLength}
          </Text>
        ) : null}
      </View>

      <View
        style={[
          styles.inputWrap,
          multiline && styles.inputWrapMultiline,
          !editable && styles.inputWrapDisabled,
          focused && styles.inputWrapFocused,
          !!error && styles.inputWrapError,
        ]}
      >
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          ref={ref}
          {...inputProps}
          value={value}
          editable={editable}
          multiline={multiline}
          maxLength={maxLength}
          style={[
            styles.input,
            multiline && styles.inputMultiline,
            style,
          ]}
          placeholderTextColor={colors.placeholder}
          secureTextEntry={secureToggle ? hidden : inputProps.secureTextEntry}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          accessibilityLabel={label}
        />
        {rightAccessory ? <View style={styles.rightAccessory}>{rightAccessory}</View> : null}
        {secureToggle ? (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10}>
            <Text style={styles.toggle}>{hidden ? 'Mostrar' : 'Ocultar'}</Text>
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : helperText ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  field: { marginBottom: 18 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  label: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.primary,
    flexShrink: 1,
  },
  charCount: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 11,
    color: colors.textMuted,
  },
  inputWrap: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  inputWrapMultiline: {
    minHeight: 96,
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  inputWrapDisabled: {
    backgroundColor: colors.track,
    opacity: 0.75,
  },
  inputWrapFocused: { borderColor: colors.primary },
  inputWrapError: { borderColor: colors.danger, backgroundColor: colors.dangerTint },
  prefix: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: colors.textMuted,
    marginRight: 8,
  },
  input: {
    flex: 1,
    minHeight: 52,
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: colors.text,
  },
  inputMultiline: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  rightAccessory: {
    marginLeft: 8,
  },
  toggle: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.primary,
    marginLeft: 8,
  },
  errorText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.danger,
    marginTop: 6,
  },
  helperText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 6,
  },
});
