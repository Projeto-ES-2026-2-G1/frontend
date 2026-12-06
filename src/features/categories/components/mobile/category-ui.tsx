import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, FontFamily, radius } from '@shared/constants';
import type { CategoryContext, CategoryTransactionType } from '../../types';

export const contexts: { key: CategoryContext; label: string }[] = [
  { key: 'COMPANY', label: 'Empresa' }, { key: 'PERSONAL', label: 'Pessoal' },
];
export const types: { key: CategoryTransactionType; label: string }[] = [
  { key: 'INCOME', label: 'Receita' }, { key: 'EXPENSE', label: 'Despesa' },
];

export function Action({ label, onPress, danger, disabled }: {
  label: string; onPress: () => void; danger?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={s.action}>
    <Text style={[s.actionLabel, danger && s.error]}>{label}</Text>
  </Pressable>;
}

export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 12 },
  title: { fontFamily: FontFamily.title, fontSize: 28, color: colors.primary },
  name: { fontFamily: FontFamily.title, fontSize: 17, color: colors.text },
  meta: { fontFamily: FontFamily.body, color: colors.textMuted, lineHeight: 20 },
  label: { fontFamily: FontFamily.bodyBold, color: colors.primary },
  error: { color: colors.danger, fontFamily: FontFamily.bodyMedium },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: 16, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6, alignSelf: 'flex-start' },
  actionLabel: { fontFamily: FontFamily.bodyBold, color: colors.primary },
  tag: { alignSelf: 'flex-start', backgroundColor: colors.track, borderRadius: radius.sm, paddingVertical: 3, paddingHorizontal: 8 },
  customTag: { backgroundColor: colors.primaryTint },
});
