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
import { colors, FontFamily, radius } from '../../constants/theme';

export type QuickAction = 'despesa' | 'receita' | 'transferencia';

type Option = {
  key: QuickAction;
  label: string;
  icon: keyof typeof Feather.glyphMap;
  fg: string;
  bg: string;
};

const OPTIONS: Option[] = [
  {
    key: 'despesa',
    label: 'Registrar despesa',
    icon: 'arrow-down-right',
    fg: colors.danger,
    bg: colors.dangerTint,
  },
  {
    key: 'receita',
    label: 'Registrar receita',
    icon: 'arrow-up-right',
    fg: colors.success,
    bg: colors.primaryTint,
  },
  {
    key: 'transferencia',
    label: 'Transferir entre contas',
    icon: 'repeat',
    fg: colors.primary,
    bg: colors.primaryTint,
  },
];

export type QuickActionsMenuProps = {
  visible: boolean;
  onClose: () => void;
  onSelect: (action: QuickAction) => void;
};

export function QuickActionsMenu({
  visible,
  onClose,
  onSelect,
}: QuickActionsMenuProps) {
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
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}
          onPress={() => {}}
        >
          <View style={styles.handle} />
          <Text style={styles.title}>Novo lançamento</Text>

          {OPTIONS.map((o) => (
            <TouchableOpacity
              key={o.key}
              style={styles.option}
              onPress={() => onSelect(o.key)}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <View style={[styles.optionIcon, { backgroundColor: o.bg }]}>
                <Feather name={o.icon} size={18} color={o.fg} />
              </View>
              <Text style={styles.optionLabel}>{o.label}</Text>
              <Feather
                name="chevron-right"
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          ))}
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
    fontFamily: FontFamily.title,
    fontSize: 18,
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
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: colors.text,
  },
});
