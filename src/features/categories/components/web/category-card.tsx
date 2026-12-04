import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BrandColors, FontFamily } from '@shared';
import type { Category } from '../../types';
import {
  categoryHasLinkedTransactions,
  getCategoryContextLabel,
  getCategoryOriginLabel,
  getCategoryTransactionTypeLabel,
  isStandardCategory,
} from '../../validation';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  TagIcon,
  TrashIcon,
} from './icons';

export interface CategoryCardProps {
  category: Category;
  isTogglingVisibility?: boolean;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
  onToggleStandardVisibility: (category: Category) => void;
}

/**
 * Cartão individual de categoria na tela `/categorias` (Página 7).
 * Diferencia visualmente categorias `Padrão` (fixas, sem editar/excluir, com controle de visibilidade)
 * de categorias `Personalizada` (editáveis e excluíveis conforme vínculo de transações).
 */
export function CategoryCard({
  category,
  isTogglingVisibility = false,
  onEdit,
  onDelete,
  onToggleStandardVisibility,
}: CategoryCardProps) {
  const isStandard = isStandardCategory(category);
  const isIncome = category.transactionType === 'INCOME';
  const hasTransactions = categoryHasLinkedTransactions(category);

  return (
    <View
      style={[
        styles.card,
        isStandard ? styles.cardStandard : styles.cardCustom,
        isStandard && !category.isActive && styles.cardInactive,
      ]}
    >
      {/* Topo: ícone + nome + badges de origem e tipo */}
      <View style={styles.header}>
        <View
          style={[
            styles.iconTile,
            isIncome ? styles.iconTileIncome : styles.iconTileExpense,
            isStandard && !category.isActive && styles.iconTileMuted,
          ]}
        >
          {isIncome ? (
            <ArrowDownIcon
              size={18}
              color={
                isStandard && !category.isActive
                  ? BrandColors.textSoft
                  : BrandColors.toReceiveText
              }
            />
          ) : (
            <ArrowUpIcon
              size={18}
              color={
                isStandard && !category.isActive
                  ? BrandColors.textSoft
                  : BrandColors.toPayText
              }
            />
          )}
        </View>

        <View style={styles.titleBlock}>
          <Text
            numberOfLines={1}
            style={[
              styles.name,
              isStandard && !category.isActive && styles.nameMuted,
            ]}
          >
            {category.name}
          </Text>
          <Text style={styles.contextCaption}>
            Contexto: {getCategoryContextLabel(category.context)}
          </Text>
        </View>
      </View>

      {/* Badges: Tipo (Receita/Despesa) + Origem (Padrão/Personalizada) + Visibilidade */}
      <View style={styles.badgesRow}>
        <View
          style={[
            styles.badge,
            isIncome ? styles.badgeIncome : styles.badgeExpense,
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              isIncome ? styles.badgeTextIncome : styles.badgeTextExpense,
            ]}
          >
            {getCategoryTransactionTypeLabel(category.transactionType)}
          </Text>
        </View>

        <View
          style={[
            styles.badge,
            isStandard ? styles.badgeStandard : styles.badgeCustom,
          ]}
        >
          {isStandard ? (
            <LockIcon size={12} color={BrandColors.textSoft} />
          ) : (
            <TagIcon size={12} color={BrandColors.darkGreen} />
          )}
          <Text
            style={[
              styles.badgeText,
              isStandard ? styles.badgeTextStandard : styles.badgeTextCustom,
            ]}
          >
            {getCategoryOriginLabel(category.origin)}
          </Text>
        </View>

        {isStandard && (
          <View
            style={[
              styles.badge,
              category.isActive ? styles.badgeVisible : styles.badgeHidden,
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                category.isActive
                  ? styles.badgeTextVisible
                  : styles.badgeTextHidden,
              ]}
            >
              {category.isActive ? 'Ativa nos seletores' : 'Oculta nos seletores'}
            </Text>
          </View>
        )}
      </View>

      {/* Rodapé de ações */}
      <View style={styles.footer}>
        {isStandard ? (
          <>
            <View style={styles.fixedNotice}>
              <LockIcon size={13} color={BrandColors.textSoft} />
              <Text style={styles.fixedNoticeText}>Categoria fixa do sistema</Text>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.visibilityButton,
                !category.isActive && styles.visibilityButtonActivate,
                pressed && styles.visibilityButtonPressed,
                isTogglingVisibility && styles.buttonDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                category.isActive
                  ? `Ocultar categoria padrão ${category.name}`
                  : `Ativar categoria padrão ${category.name}`
              }
              disabled={isTogglingVisibility}
              onPress={() => onToggleStandardVisibility(category)}
            >
              {category.isActive ? (
                <EyeOffIcon size={14} color={BrandColors.textSoft} />
              ) : (
                <EyeIcon size={14} color={BrandColors.darkGreen} />
              )}
              <Text
                style={[
                  styles.visibilityButtonText,
                  !category.isActive && styles.visibilityButtonTextActivate,
                ]}
              >
                {category.isActive ? 'Ocultar' : 'Ativar'}
              </Text>
            </Pressable>
          </>
        ) : (
          <>
            {hasTransactions ? (
              <Text style={styles.linkedTransactionsNote}>
                {category.transactionsCount > 0
                  ? `${category.transactionsCount} ${
                      category.transactionsCount === 1
                        ? 'transação vinculada'
                        : 'transações vinculadas'
                    }`
                  : 'Possui transações vinculadas'}
              </Text>
            ) : (
              <Text style={styles.customHelperNote}>Editável e excluível</Text>
            )}

            <View style={styles.customActions}>
              <Pressable
                style={({ pressed }) => [
                  styles.editButton,
                  pressed && styles.editButtonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Editar categoria ${category.name}`}
                onPress={() => onEdit(category)}
              >
                <EditIcon size={14} color={BrandColors.darkGreen} />
                <Text style={styles.editButtonText}>Editar</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.deleteButton,
                  pressed && styles.deleteButtonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Excluir categoria ${category.name}`}
                onPress={() => onDelete(category)}
              >
                <TrashIcon size={14} color={BrandColors.toPayText} />
                <Text style={styles.deleteButtonText}>Excluir</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexBasis: 310,
    minWidth: 260,
    borderRadius: 18,
    padding: 18,
    backgroundColor: BrandColors.white,
    borderWidth: 1.5,
    gap: 14,
  },
  cardStandard: {
    borderColor: '#E1E5DF',
  },
  cardCustom: {
    borderColor: BrandColors.lightGreen,
    backgroundColor: '#FCFDFB',
  },
  cardInactive: {
    backgroundColor: '#F5F6F4',
    borderColor: '#DFE3DC',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconTileIncome: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  iconTileExpense: {
    backgroundColor: BrandColors.toPayBg,
  },
  iconTileMuted: {
    backgroundColor: BrandColors.lightGray,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  name: {
    fontFamily: FontFamily.title,
    fontSize: 17,
    lineHeight: 22,
    color: BrandColors.text,
  },
  nameMuted: {
    color: BrandColors.textSoft,
  },
  contextCaption: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },

  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  badgeText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
  },
  badgeIncome: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  badgeTextIncome: {
    color: BrandColors.toReceiveText,
  },
  badgeExpense: {
    backgroundColor: BrandColors.toPayBg,
  },
  badgeTextExpense: {
    color: BrandColors.toPayText,
  },
  badgeStandard: {
    backgroundColor: '#ECEFE9',
  },
  badgeTextStandard: {
    color: BrandColors.textSoft,
  },
  badgeCustom: {
    backgroundColor: '#E2F1DC',
  },
  badgeTextCustom: {
    color: BrandColors.darkGreen,
  },
  badgeVisible: {
    backgroundColor: '#F0F6EE',
  },
  badgeTextVisible: {
    color: BrandColors.toReceiveText,
  },
  badgeHidden: {
    backgroundColor: '#EAECE8',
  },
  badgeTextHidden: {
    color: BrandColors.textSoft,
  },

  footer: {
    marginTop: 'auto',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: BrandColors.lightGray,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  fixedNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fixedNoticeText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  visibilityButton: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  visibilityButtonActivate: {
    borderColor: BrandColors.lightGreen,
    backgroundColor: '#EEF6EB',
  },
  visibilityButtonPressed: {
    opacity: 0.85,
  },
  visibilityButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  visibilityButtonTextActivate: {
    color: BrandColors.darkGreen,
  },
  buttonDisabled: {
    opacity: 0.6,
  },

  customHelperNote: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  linkedTransactionsNote: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: BrandColors.toPayText,
  },
  customActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 'auto',
  },
  editButton: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editButtonPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  editButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.darkGreen,
  },
  deleteButton: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 9,
    backgroundColor: BrandColors.toPayBg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deleteButtonPressed: {
    opacity: 0.85,
  },
  deleteButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.toPayText,
  },
});
