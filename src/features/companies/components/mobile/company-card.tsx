import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { PrimaryButton } from '@shared/components';
import { colors, FontFamily, radius, shadow } from '@shared/constants';
import { formatCnpj } from '@shared/utils';
import type { Company } from '../../types';
import { getCompanyInitials } from '../../validation';

export interface CompanyCardMobileProps {
  company: Company;
  isActive: boolean;
  isUpdatingPrimary?: boolean;
  disabled?: boolean;
  onSelectActive: (company: Company) => void;
  onSetPrimary: (company: Company) => void;
  onEdit: (company: Company) => void;
}

export function CompanyCardMobile({
  company,
  isActive,
  isUpdatingPrimary = false,
  disabled = false,
  onSelectActive,
  onSetPrimary,
  onEdit,
}: CompanyCardMobileProps) {
  const details: {
    key: string;
    icon: keyof typeof Feather.glyphMap;
    label: string;
    value: string;
  }[] = [];

  if (company.tradeName) {
    details.push({
      key: 'tradeName',
      icon: 'tag',
      label: 'Nome fantasia',
      value: company.tradeName,
    });
  }
  if (company.businessType) {
    details.push({
      key: 'businessType',
      icon: 'briefcase',
      label: 'Tipo de negócio',
      value: company.businessType,
    });
  }
  if (company.cnpj) {
    details.push({
      key: 'cnpj',
      icon: 'file-text',
      label: 'CNPJ',
      value: formatCnpj(company.cnpj),
    });
  }
  if (company.email) {
    details.push({
      key: 'email',
      icon: 'mail',
      label: 'E-mail',
      value: company.email,
    });
  }

  return (
    <View style={[styles.card, isActive && styles.cardActive]}>
      <View style={styles.topRow}>
        <View style={[styles.avatar, isActive && styles.avatarActive]}>
          <Text style={[styles.avatarText, isActive && styles.avatarTextActive]}>
            {getCompanyInitials(company.name)}
          </Text>
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.name} numberOfLines={2}>
            {company.name}
          </Text>

          {(company.isPrimary || isActive) && (
            <View style={styles.badges}>
              {company.isPrimary ? (
                <View style={styles.primaryBadge}>
                  <Feather name="star" size={11} color={colors.primary} />
                  <Text style={styles.primaryBadgeText}>Principal</Text>
                </View>
              ) : null}

              {isActive ? (
                <View style={styles.activeBadge}>
                  <Feather name="check-circle" size={11} color={colors.surface} />
                  <Text style={styles.activeBadgeText}>Ativa</Text>
                </View>
              ) : null}
            </View>
          )}
        </View>
      </View>

      {details.length > 0 ? (
        <View style={styles.details}>
          {details.map((item) => (
            <View key={item.key} style={styles.detailRow}>
              <Feather name={item.icon} size={13} color={colors.textMuted} />
              <Text style={styles.detailLabel}>{item.label}:</Text>
              <Text style={styles.detailValue} numberOfLines={1}>
                {item.value}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.noDetails}>
          Nenhum detalhe adicional cadastrado. Toque em Editar para complementar.
        </Text>
      )}

      <View style={styles.actions}>
        {!isActive ? (
          <PrimaryButton
            title="Usar como ativa"
            variant="secondary"
            size="sm"
            icon="check-circle"
            disabled={disabled}
            onPress={() => onSelectActive(company)}
            style={styles.actionButton}
          />
        ) : null}

        {!company.isPrimary ? (
          <PrimaryButton
            title={isUpdatingPrimary ? 'Atualizando...' : 'Definir principal'}
            variant="outline"
            size="sm"
            icon="star"
            loading={isUpdatingPrimary}
            disabled={disabled || isUpdatingPrimary}
            onPress={() => onSetPrimary(company)}
            style={styles.actionButton}
          />
        ) : null}

        <PrimaryButton
          title="Editar"
          variant="outline"
          size="sm"
          icon="edit-2"
          disabled={disabled}
          onPress={() => onEdit(company)}
          style={styles.editButton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 14,
    ...shadow,
  },
  cardActive: {
    borderColor: colors.primary,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarActive: {
    backgroundColor: colors.primary,
  },
  avatarText: {
    fontFamily: FontFamily.title,
    fontSize: 15,
    color: colors.primary,
  },
  avatarTextActive: {
    color: colors.surface,
  },
  titleBlock: {
    flex: 1,
    gap: 6,
  },
  name: {
    fontFamily: FontFamily.title,
    fontSize: 17,
    color: colors.text,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  primaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.primaryTint,
  },
  primaryBadgeText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
    color: colors.primary,
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  activeBadgeText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
    color: colors.surface,
  },
  details: {
    gap: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.textMuted,
  },
  detailValue: {
    flex: 1,
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.text,
  },
  noDetails: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 2,
  },
  actionButton: {
    flexGrow: 1,
  },
  editButton: {
    minWidth: 96,
  },
});
