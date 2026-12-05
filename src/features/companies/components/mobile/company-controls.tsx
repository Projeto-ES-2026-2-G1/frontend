import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, FontFamily, radius } from '@shared/constants';
import { useCompanies } from '../../context';

export const businessTypes: Record<string, string> = {
  COMERCIO: 'Comércio', SERVICOS: 'Serviços', INDUSTRIA: 'Indústria', OUTROS: 'Outros',
};

type ActionProps = { label: string; onPress: () => void; disabled?: boolean; selected?: boolean };

export function Action({ label, onPress, disabled, selected }: ActionProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled, selected }} disabled={disabled}
      onPress={onPress} style={[s.action, selected && s.selected, disabled && s.disabled]}>
      <Text style={s.label}>{label}</Text>
    </Pressable>
  );
}

export function ActiveCompanySelector() {
  const { companies, activeCompany, setActiveCompanyId } = useCompanies();
  const [open, setOpen] = useState(false);
  if (!activeCompany) return null;
  return (
    <View style={s.selector}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
        accessibilityLabel={'Empresa ativa: ' + activeCompany.name} onPress={() => setOpen(!open)} style={s.trigger}>
        <Feather name="briefcase" size={16} color={colors.primary} />
        <Text numberOfLines={1} style={s.name}>{activeCompany.name}</Text>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
      </Pressable>
      {open && companies.map(company => (
        <Action key={company.id} label={company.name} selected={company.id === activeCompany.id}
          onPress={() => { setActiveCompanyId(company.id); setOpen(false); }} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.sm },
  selected: { backgroundColor: colors.primaryTint },
  disabled: { opacity: 0.55 },
  label: { color: colors.primary, fontFamily: FontFamily.bodyBold },
  selector: { backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: 6, marginVertical: 8 },
  trigger: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8 },
  name: { flexShrink: 1, fontFamily: FontFamily.bodyBold, color: colors.primary },
});
