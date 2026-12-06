import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BrandColors, FontFamily } from '@shared';
import { PlusIcon } from '@features/dashboard/components/web/icons';
import { useCategories } from '../../context';
import type {
  Category,
  CategoryContext,
  CategoryTransactionType,
} from '../../types';
import {
  getCategoryContextLabel,
  getCategoryOriginLabel,
  getCategoryTransactionTypeLabel,
} from '../../validation';
import { CheckIcon, ChevronDownIcon, TagIcon } from './icons';

export interface CategorySelectorProps {
  /** ID da categoria selecionada (ou `null` / `''`). */
  value: string | null;
  onChange: (categoryId: string, category: Category) => void;
  /** Filtra dinamicamente por contexto (`COMPANY` ou `PERSONAL`). */
  context: CategoryContext;
  /** Filtra dinamicamente por tipo (`INCOME` ou `EXPENSE`). */
  transactionType?: CategoryTransactionType;
  label?: string;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  /** Permite exibir categorias ativas do contexto quando o recorte por tipo estiver vazio (ex.: Receita Pessoal). */
  fallbackToContextCategories?: boolean;
  /** Atalho opcional para abrir a criação de nova categoria diretamente do seletor (#50). */
  onRequestCreateCategory?: () => void;
}

/**
 * Seletor reutilizável de categoria para formulários de receitas e despesas (#50).
 * Exibe apenas categorias padrão ativas (checklist da Página 3) + categorias personalizadas,
 * filtradas por contexto e tipo de lançamento.
 */
export function CategorySelector({
  value,
  onChange,
  context,
  transactionType,
  label = 'Categoria',
  placeholder = 'Selecione uma categoria',
  error,
  disabled = false,
  fallbackToContextCategories = true,
  onRequestCreateCategory,
}: CategorySelectorProps) {
  const { getSelectableCategories, categories } = useCategories();
  const [open, setOpen] = useState(false);

  const directOptions = useMemo(
    () =>
      getSelectableCategories({
        context,
        transactionType: transactionType ?? 'ALL',
      }),
    [getSelectableCategories, context, transactionType]
  );

  const fallbackOptions = useMemo(
    () =>
      fallbackToContextCategories && transactionType && directOptions.length === 0
        ? getSelectableCategories({
            context,
            transactionType: 'ALL',
          })
        : [],
    [
      fallbackToContextCategories,
      transactionType,
      directOptions.length,
      getSelectableCategories,
      context,
    ]
  );

  const isContextFallback = fallbackOptions.length > 0;
  const options = isContextFallback ? fallbackOptions : directOptions;

  const selectedCategory = useMemo(() => {
    if (!value) return null;
    const normalized = value.trim().toLowerCase();
    return (
      options.find((item) => item.id === value) ??
      categories.find((item) => item.id === value) ??
      options.find((item) => item.name.trim().toLowerCase() === normalized) ??
      categories.find(
        (item) =>
          item.context === context &&
          item.name.trim().toLowerCase() === normalized
      ) ??
      null
    );
  }, [options, categories, context, value]);

  function handleSelect(category: Category) {
    onChange(category.id, category);
    setOpen(false);
  }

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}

      <Pressable
        style={({ pressed }) => [
          styles.trigger,
          Boolean(error) && styles.triggerError,
          disabled && styles.triggerDisabled,
          pressed && !disabled && styles.triggerPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={
          selectedCategory ? `${label}: ${selectedCategory.name}` : placeholder
        }
        disabled={disabled}
        onPress={() => setOpen(true)}
      >
        <TagIcon
          size={16}
          color={selectedCategory ? BrandColors.darkGreen : BrandColors.textSoft}
        />
        <Text
          numberOfLines={1}
          style={[
            styles.triggerText,
            !selectedCategory && styles.triggerPlaceholder,
          ]}
        >
          {selectedCategory ? selectedCategory.name : placeholder}
        </Text>
        <ChevronDownIcon size={16} color={BrandColors.textSoft} />
      </Pressable>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Fechar seletor de categorias"
            onPress={() => setOpen(false)}
          />

          <View style={styles.popover} accessibilityViewIsModal>
            <View style={styles.popoverHeader}>
              <Text style={styles.popoverTitle}>Selecionar categoria</Text>
              <Text style={styles.popoverSubtitle}>
                {getCategoryContextLabel(context)}
                {transactionType
                  ? ` · ${getCategoryTransactionTypeLabel(transactionType)}`
                  : ''}
              </Text>
              {isContextFallback && (
                <Text style={styles.fallbackNotice}>
                  Nenhuma categoria específica para{' '}
                  {transactionType
                    ? getCategoryTransactionTypeLabel(transactionType).toLowerCase()
                    : 'este tipo'}{' '}
                  neste contexto; exibindo categorias ativas de{' '}
                  {getCategoryContextLabel(context)}.
                </Text>
              )}
            </View>

            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator
            >
              {options.length === 0 ? (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyTitle}>Nenhuma categoria disponível</Text>
                  <Text style={styles.emptySubtitle}>
                    Ative categorias padrão ou crie uma categoria personalizada para este contexto
                    e tipo.
                  </Text>
                </View>
              ) : (
                options.map((category) => {
                  const isSelected = category.id === selectedCategory?.id;
                  return (
                    <Pressable
                      key={category.id}
                      style={({ pressed }) => [
                        styles.optionRow,
                        isSelected && styles.optionRowSelected,
                        pressed && !isSelected && styles.optionRowPressed,
                      ]}
                      accessibilityRole="button"
                      onPress={() => handleSelect(category)}
                    >
                      <View style={styles.optionInfo}>
                        <Text
                          style={[
                            styles.optionName,
                            isSelected && styles.optionNameSelected,
                          ]}
                        >
                          {category.name}
                        </Text>
                        <Text style={styles.optionMeta}>
                          {getCategoryOriginLabel(category.origin)} ·{' '}
                          {getCategoryTransactionTypeLabel(category.transactionType)}
                        </Text>
                      </View>

                      {isSelected && (
                        <CheckIcon size={16} color={BrandColors.darkGreen} />
                      )}
                    </Pressable>
                  );
                })
              )}
            </ScrollView>

            {onRequestCreateCategory && (
              <View style={styles.popoverFooter}>
                <Pressable
                  style={({ pressed }) => [
                    styles.createAction,
                    pressed && styles.createActionPressed,
                  ]}
                  accessibilityRole="button"
                  onPress={() => {
                    setOpen(false);
                    onRequestCreateCategory();
                  }}
                >
                  <PlusIcon size={16} color={BrandColors.darkGreen} />
                  <Text style={styles.createActionText}>Nova categoria personalizada</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  label: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  trigger: {
    height: 46,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    borderRadius: 12,
    backgroundColor: BrandColors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  triggerPressed: {
    borderColor: BrandColors.darkGreen,
  },
  triggerError: {
    borderColor: BrandColors.toPayText,
  },
  triggerDisabled: {
    opacity: 0.6,
    backgroundColor: '#F5F6F4',
  },
  triggerText: {
    flex: 1,
    fontFamily: FontFamily.body,
    fontSize: 15,
    color: BrandColors.text,
  },
  triggerPlaceholder: {
    color: 'rgba(91, 102, 96, 0.78)',
  },
  errorText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: BrandColors.toPayText,
  },

  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 42, 32, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  popover: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '80%',
    borderRadius: 18,
    backgroundColor: BrandColors.white,
    padding: 18,
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  popoverHeader: {
    gap: 2,
  },
  popoverTitle: {
    fontFamily: FontFamily.title,
    fontSize: 18,
    color: BrandColors.darkGreen,
  },
  popoverSubtitle: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  fallbackNotice: {
    marginTop: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#F3FAF1',
    fontFamily: FontFamily.body,
    fontSize: 12,
    lineHeight: 16,
    color: BrandColors.darkGreen,
  },
  list: {
    flexShrink: 1,
  },
  listContent: {
    gap: 6,
  },
  emptyState: {
    paddingVertical: 20,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  emptySubtitle: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 18,
    color: BrandColors.textSoft,
    textAlign: 'center',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  optionRowPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  optionRowSelected: {
    backgroundColor: '#EEF6EB',
  },
  optionInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  optionName: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 14,
    color: BrandColors.text,
  },
  optionNameSelected: {
    fontFamily: FontFamily.bodyBold,
    color: BrandColors.darkGreen,
  },
  optionMeta: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },

  popoverFooter: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: BrandColors.lightGray,
  },
  createAction: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#EEF6EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  createActionPressed: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  createActionText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.darkGreen,
  },
});
