import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SegmentedControl } from '@shared/components';
import { colors } from '@shared/constants';
import type { Company, DashboardFilter, OverviewScope } from '../../types/overview';

const OPTIONS: { key: OverviewScope; label: string }[] = [
  { key: 'personal', label: 'Pessoal' },
  { key: 'companies', label: 'Empresas' },
  { key: 'company', label: 'Empresa' },
];

type OverviewFilterProps = {
  value: DashboardFilter;
  companies: Company[];
  onChange: (filter: DashboardFilter) => void;
};

export function OverviewFilter({ value, companies, onChange }: OverviewFilterProps) {
  function select(scope: OverviewScope) {
    if (scope !== 'company') {
      onChange({ scope });
      return;
    }
    const preferred = companies.find((c) => c.isPrimary) ?? companies[0];
    onChange({ scope: 'company', companyId: value.companyId ?? preferred?.id });
  }

  return (
    <View style={styles.wrapper}>
      <SegmentedControl options={OPTIONS} value={value.scope} onChange={select} />

      {value.scope === 'company' &&
        (companies.length === 0 ? (
          <Text style={styles.hint}>Nenhuma empresa cadastrada ainda.</Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            {companies.map((c) => {
              const active = c.id === value.companyId;
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => onChange({ scope: 'company', companyId: c.id })}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                    numberOfLines={1}
                  >
                    {c.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 12 },
  chips: { gap: 8, paddingTop: 10 },
  chip: {
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.text, maxWidth: 160 },
  chipTextActive: { color: colors.surface },
  hint: { fontSize: 12, color: colors.textMuted, marginTop: 10 },
});