import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { PrimaryButton } from '@shared/components';
import { colors, FontFamily, radius, shadow } from '@shared/constants';
import type { Category } from '../../types';
import {
  categoryHasLinkedTransactions,
  getCategoryOriginLabel,
  getCategoryTransactionTypeLabel,
  isStandardCategory,
} from '../../validation';

export interface CategoryCardMobileProps {
  category: Category;
  isToggling?: boolean;
  disabled?: boolean;
  onToggleStandardActive?: (category: Category) => void;
  onEdit?: (category: Category) => void;
  onDelete?: (category: Category) => void;
}

export function CategoryCardMobile({
  category,
  isToggling = false,
  disabled = false,
  onToggleStandardActive,
  onEdit,
  onDelete,
}: CategoryCardMobileProps) {
  const isStandard = isStandardCategory(category);
  const isIncome = category.transactionType === 'INCOME';
  const hasLinked = categoryHasLinkedTransactions(category);
  const isInactiveStandard = isStandard && !category.isActive;

  const linkedLabel =
    category.transactionsCount > 0
      ? `${category.transactionsCount} ${
          category.transactionsCount === 1 ? 'lançamento' : 'lançamentos'
        }`
      : 'Com lançamentos';

  return (
    <View
      style={[
        styles.card,
        !isStandard && styles.cardCustom,
        isInactiveStandard && styles.cardInactive,
      ]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.typeIcon,
            isIncome ? styles.typeIconIncome : styles.typeIconExpense,
          ]}
        >
          <Feather
            name={isIncome ? 'arrow-up-right' : 'arrow-down-right'}
            size={18}
            color={isIncome ? colors.success : colors.danger}
          />
        </View>

        <View style={styles.titleBlock}>
          <Text
            style={[
              styles.name,
              isInactiveStandard && styles.nameInactive,
            ]}
            numberOfLines={2}
          >
            {category.name}
          </Text>

          <View style={styles.badges}>
            <View
              style={[
                styles.typeBadge,
                isIncome ? styles.typeBadgeIncome : styles.typeBadgeExpense,
              ]}
            >
              <Text
                style={[
                  styles.typeBadgeText,
                  isIncome
                    ? styles.typeBadgeTextIncome
                    : styles.typeBadgeTextExpense,
                ]}
              >
                {getCategoryTransactionTypeLabel(category.transactionType)}
              </Text>
            </View>

            <View
              style={[
                styles.originBadge,
                !isStandard && styles.originBadgeCustom,
              ]}
            >
              <Feather
                name={isStandard ? 'lock' : 'tag'}
                size={11}
                color={isStandard ? colors.textMuted : colors.primary}
              />
              <Text
                style={[
                  styles.originBadgeText,
                  !isStandard && styles.originBadgeTextCustom,
                ]}
              >
                {getCategoryOriginLabel(category.origin)}
              </Text>
            </View>

            {isStandard ? (
              <View
                style={[
                  styles.statusBadge,
                  category.isActive
                    ? styles.statusBadgeActive
                    : styles.statusBadgeHidden,
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    category.isActive
                      ? styles.statusBadgeTextActive
                      : styles.statusBadgeTextHidden,
                  ]}
                >
                  {category.isActive
                    ? 'Ativa nos seletores'
                    : 'Oculta nos seletores'}
                </Text>
              </View>
            ) : hasLinked ? (
              <View style={styles.linkedBadge}>
                <Feather name="link-2" size={11} color={colors.danger} />
                <Text style={styles.linkedBadgeText}>{linkedLabel}</Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      <Text style={styles.metaText}>
        {isStandard
          ? 'Categoria fixa do sistema — ative ou oculte dos seletores de lançamento.'
          : hasLinked
            ? 'Categoria personalizada vinculada a lançamentos existentes.'
            : 'Categoria personalizada — editável e excluível.'}
      </Text>

      <View style={styles.actions}>
        {isStandard ? (
          <PrimaryButton
            title={
              isToggling
                ? 'Atualizando...'
                : category.isActive
                  ? 'Ocultar'
                  : 'Ativar'
            }
            variant={category.isActive ? 'outline' : 'secondary'}
            size="sm"
            icon={category.isActive ? 'eye-off' : 'eye'}
            loading={isToggling}
            disabled={disabled || isToggling}
            onPress={() => onToggleStandardActive?.(category)}
            style={styles.actionButton}
          />
        ) : (
          <>
            <PrimaryButton
              title="Editar"
              variant="outline"
              size="sm"
              icon="edit-2"
              disabled={disabled}
              onPress={() => onEdit?.(category)}
              style={styles.actionButton}
            />
            <PrimaryButton
              title="Excluir"
              variant="danger-outline"
              size="sm"
              icon="trash-2"
              disabled={disabled}
              onPress={() => onDelete?.(category)}
              style={styles.actionButton}
            />
          </>
        )}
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
    gap: 12,
    ...shadow,
  },
  cardCustom: {
    borderColor: colors.primarySoft,
  },
  cardInactive: {
    opacity: 0.72,
    backgroundColor: '#F5F7F4',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  typeIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeIconIncome: {
    backgroundColor: colors.primaryTint,
  },
  typeIconExpense: {
    backgroundColor: colors.dangerTint,
  },
  titleBlock: {
    flex: 1,
    gap: 6,
  },
  name: {
    fontFamily: FontFamily.title,
    fontSize: 16,
    color: colors.text,
  },
  nameInactive: {
    color: colors.textMuted,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  typeBadgeIncome: {
    backgroundColor: colors.primaryTint,
  },
  typeBadgeExpense: {
    backgroundColor: colors.dangerTint,
  },
  typeBadgeText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
  },
  typeBadgeTextIncome: {
    color: colors.success,
  },
  typeBadgeTextExpense: {
    color: colors.danger,
  },
  originBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.track,
  },
  originBadgeCustom: {
    backgroundColor: colors.primaryTint,
  },
  originBadgeText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 11,
    color: colors.textMuted,
  },
  originBadgeTextCustom: {
    fontFamily: FontFamily.bodyBold,
    color: colors.primary,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusBadgeActive: {
    backgroundColor: '#E6F4EA',
  },
  statusBadgeHidden: {
    backgroundColor: colors.track,
  },
  statusBadgeText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 10,
  },
  statusBadgeTextActive: {
    color: colors.success,
  },
  statusBadgeTextHidden: {
    color: colors.textMuted,
  },
  linkedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.dangerTint,
  },
  linkedBadgeText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
    color: colors.danger,
  },
  metaText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  actionButton: {
    flex: 1,
  },
});
