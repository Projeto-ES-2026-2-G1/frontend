import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { colors, FontFamily, radius } from '@shared/constants';

export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }}
    onPress={onPress} style={[s.chip, active && s.chipActive]}>
    <Text style={[s.chipLabel, active && s.onPrimary]}>{label}</Text>
  </Pressable>;
}

export function HistoryModal({ title, onClose, busy, children }: {
  title: string; onClose: () => void; busy?: boolean; children: ReactNode;
}) {
  return <Modal visible animationType="slide" onRequestClose={() => { if (!busy) onClose(); }}>
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
          <View style={s.row}>
            <Text accessibilityRole="header" style={[s.title, s.flex]}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar" disabled={busy} onPress={onClose} style={s.icon}>
              <Feather name="x" size={22} color={colors.primary} />
            </Pressable>
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </Modal>;
}

export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 }, content: { padding: 18, paddingBottom: 32, gap: 12 },
  section: { gap: 10 }, row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  title: { fontSize: 26, color: colors.primary, fontFamily: FontFamily.title },
  name: { fontSize: 17, color: colors.text, fontFamily: FontFamily.title },
  label: { color: colors.primary, fontFamily: FontFamily.bodyBold },
  muted: { color: colors.textMuted, fontFamily: FontFamily.body },
  error: { color: colors.danger, fontFamily: FontFamily.bodyMedium },
  chip: { paddingHorizontal: 12, minHeight: 44, justifyContent: 'center', backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipLabel: { color: colors.primary, fontFamily: FontFamily.bodyMedium },
  onPrimary: { color: colors.surface },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  card: { padding: 16, backgroundColor: colors.surface, borderRadius: radius.lg, gap: 6 },
  summary: { padding: 18, borderRadius: radius.lg, backgroundColor: colors.primary, gap: 6 },
  balance: { fontSize: 28, fontFamily: FontFamily.title, color: colors.surface },
  income: { color: colors.success }, expense: { color: colors.danger },
  destructive: { minHeight: 50, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.danger },
});
