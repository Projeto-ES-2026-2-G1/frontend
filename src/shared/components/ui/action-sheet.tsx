import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '@shared/constants';

export type ActionSheetTone = 'default' | 'success' | 'danger';

export type ActionSheetOption<T extends string> = {
  key: T;
  label: string;
  icon: keyof typeof Feather.glyphMap;
  tone?: ActionSheetTone;
};

const TONES: Record<ActionSheetTone, { fg: string; bg: string }> = {
  default: { fg: colors.primary, bg: colors.primaryTint },
  success: { fg: colors.success, bg: colors.primaryTint },
  danger: { fg: colors.danger, bg: colors.dangerTint },
};

type ActionSheetProps<T extends string> = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  options: ActionSheetOption<T>[];
  onSelect: (key: T) => void;
};

export function ActionSheet<T extends string>({
  visible,
  onClose,
  title,
  options,
  onSelect,
}: ActionSheetProps<T>) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Fechar menu"
      >
        {/* O Pressable interno impede que tocar na folha feche o menu. */}
        <Pressable
          style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}
          onPress={() => {}}
        >
          <View style={styles.handle} />
          {title ? <Text style={styles.title}>{title}</Text> : null}

          {options.map((o) => {
            const tone = TONES[o.tone ?? 'default'];
            return (
              <TouchableOpacity
                key={o.key}
                style={styles.option}
                onPress={() => onSelect(o.key)}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                <View style={[styles.optionIcon, { backgroundColor: tone.bg }]}>
                  <Feather name={o.icon} size={18} color={tone.fg} />
                </View>
                <Text style={styles.optionLabel}>{o.label}</Text>
                <Feather name="chevron-right" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 42, 31, 0.45)',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
  },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
});