import React, { useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { PickerSheet, type PickerOption } from '@shared/components';
import { colors, FontFamily, radius } from '@shared/constants';
import { formatCnpj } from '@shared/utils';
import { useCompanies } from '../../context';
import { getCompanyBusinessTypeLabel, getCompanyInitials } from '../../validation';

export interface ActiveCompanyPickerMobileProps {
  /** Exibe o botão "Gerenciar empresas" no rodapé do seletor. */
  showManageLink?: boolean;
  onSelectCompany?: (companyId: string, companyName: string) => void;
  style?: StyleProp<ViewStyle>;
}

export function ActiveCompanyPickerMobile({
  showManageLink = true,
  onSelectCompany,
  style,
}: ActiveCompanyPickerMobileProps) {
  const { companies, activeCompany, activeCompanyId, setActiveCompanyId } =
    useCompanies();
  const [open, setOpen] = useState(false);

  const options = useMemo<PickerOption<string>[]>(
    () =>
      companies.map((company) => {
        const meta = [
          company.tradeName,
          getCompanyBusinessTypeLabel(company.businessType),
          company.cnpj ? formatCnpj(company.cnpj) : null,
        ]
          .filter(Boolean)
          .join(' · ');

        return {
          value: company.id,
          label: company.name,
          subtitle: meta || undefined,
          badge: company.isPrimary ? 'Principal' : undefined,
          icon: 'briefcase',
        };
      }),
    [companies]
  );

  function handleSelect(companyId: string) {
    setActiveCompanyId(companyId);
    const chosen = companies.find((c) => c.id === companyId);
    if (chosen) {
      onSelectCompany?.(chosen.id, chosen.name);
    }
  }

  return (
    <>
      <TouchableOpacity
        style={[styles.trigger, style]}
        onPress={() => setOpen(true)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Selecionar empresa ativa"
      >
        <View style={styles.initials}>
          <Text style={styles.initialsText}>
            {activeCompany ? getCompanyInitials(activeCompany.name) : 'ME'}
          </Text>
        </View>

        <View style={styles.triggerText}>
          <Text style={styles.triggerLabel}>Empresa ativa</Text>
          <View style={styles.nameRow}>
            <Text style={styles.triggerName} numberOfLines={1}>
              {activeCompany?.name ?? 'Nenhuma empresa cadastrada'}
            </Text>
            {activeCompany?.isPrimary ? (
              <Feather name="star" size={12} color={colors.primary} />
            ) : null}
          </View>
        </View>

        <Feather name="chevron-down" size={18} color={colors.textMuted} />
      </TouchableOpacity>

      <PickerSheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Selecionar empresa ativa"
        subtitle="Escolha qual empresa fica em destaque nas telas de gestão."
        options={options}
        selectedValue={activeCompanyId}
        onSelect={handleSelect}
        searchable={companies.length > 4}
        searchPlaceholder="Buscar empresa..."
        emptyMessage="Nenhuma empresa cadastrada ainda."
        footerAction={
          showManageLink
            ? {
                label: 'Gerenciar empresas',
                icon: 'briefcase',
                onPress: () => router.push('/empresas'),
              }
            : undefined
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  initials: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    fontFamily: FontFamily.title,
    fontSize: 13,
    color: colors.primary,
  },
  triggerText: {
    flex: 1,
    gap: 1,
  },
  triggerLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 11,
    color: colors.textMuted,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  triggerName: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: colors.text,
    flexShrink: 1,
  },
});
