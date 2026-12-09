import React, { useMemo, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import {
  PickerSheet,
  PickerTrigger,
  type PickerOption,
} from '@shared/components';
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

export interface CategoryPickerMobileProps {
  /** ID da categoria selecionada (ou `'ALL'` quando `includeAllOption` é `true`). */
  value: string | null;
  onChange: (categoryId: string, category?: Category) => void;
  context?: CategoryContext | 'ALL';
  transactionType?: CategoryTransactionType | 'ALL';
  label?: string;
  placeholder?: string;
  error?: string;
  helperText?: string;
  disabled?: boolean;
  /** Permite exibir todas as categorias ativas do contexto quando o recorte por tipo estiver vazio (ex.: Receita Pessoal). */
  fallbackToContextCategories?: boolean;
  /** Inclui opção "Todas as categorias" (`'ALL'`) para filtros. */
  includeAllOption?: boolean;
  allOptionLabel?: string;
  /** Atalho opcional para abrir a criação de nova categoria diretamente do seletor. */
  onRequestCreateCategory?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function CategoryPickerMobile({
  value,
  onChange,
  context = 'ALL',
  transactionType = 'ALL',
  label = 'Categoria',
  placeholder = 'Selecione uma categoria',
  error,
  helperText,
  disabled = false,
  fallbackToContextCategories = true,
  includeAllOption = false,
  allOptionLabel = 'Todas as categorias',
  onRequestCreateCategory,
  style,
}: CategoryPickerMobileProps) {
  const { getSelectableCategories, categories } = useCategories();
  const [open, setOpen] = useState(false);

  const { availableCategories, usedFallback } = useMemo(() => {
    const direct = getSelectableCategories({ context, transactionType });
    if (
      direct.length > 0 ||
      !fallbackToContextCategories ||
      includeAllOption ||
      context === 'ALL' ||
      transactionType === 'ALL'
    ) {
      return { availableCategories: direct, usedFallback: false };
    }

    const fallback = getSelectableCategories({
      context,
      transactionType: 'ALL',
    });
    return {
      availableCategories: fallback,
      usedFallback: fallback.length > 0,
    };
  }, [
    context,
    fallbackToContextCategories,
    getSelectableCategories,
    includeAllOption,
    transactionType,
  ]);

  const selectedCategory = useMemo(() => {
    if (!value || value === 'ALL') return null;
    return (
      availableCategories.find((item) => item.id === value) ??
      categories.find((item) => item.id === value) ??
      null
    );
  }, [availableCategories, categories, value]);

  const options = useMemo<PickerOption<string>[]>(() => {
    const categoryOptions: PickerOption<string>[] = availableCategories.map(
      (cat) => ({
        value: cat.id,
        label: cat.name,
        subtitle: `${getCategoryTransactionTypeLabel(cat.transactionType)} · ${getCategoryContextLabel(cat.context)}`,
        badge: getCategoryOriginLabel(cat.origin),
        icon: cat.transactionType === 'INCOME' ? 'arrow-up-right' : 'arrow-down-right',
      })
    );

    if (!includeAllOption) return categoryOptions;

    return [
      {
        value: 'ALL',
        label: allOptionLabel,
        subtitle: 'Considerar todas as categorias ativas',
        icon: 'layers',
      },
      ...categoryOptions,
    ];
  }, [allOptionLabel, availableCategories, includeAllOption]);

  const valueText = selectedCategory
    ? selectedCategory.name
    : includeAllOption
      ? allOptionLabel
      : null;

  const sheetSubtitle = usedFallback
    ? `Nenhuma categoria específica de ${getCategoryTransactionTypeLabel(
        transactionType as CategoryTransactionType
      )} ativa neste contexto — exibindo todas as categorias ativas de ${getCategoryContextLabel(
        context as CategoryContext
      )}.`
    : 'Apenas categorias padrão ativas e personalizadas aparecem aqui.';

  return (
    <>
      <PickerTrigger
        label={label}
        valueText={valueText}
        placeholder={placeholder}
        error={error}
        helperText={helperText}
        icon="tag"
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={style}
      />

      <PickerSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={label.replace(/\s*\*$/, '')}
        subtitle={sheetSubtitle}
        options={options}
        selectedValue={value ?? (includeAllOption ? 'ALL' : null)}
        onSelect={(selectedId) => {
          if (selectedId === 'ALL') {
            onChange('ALL');
            return;
          }
          const matched = availableCategories.find(
            (item) => item.id === selectedId
          );
          onChange(selectedId, matched);
        }}
        searchable={availableCategories.length > 5}
        searchPlaceholder="Buscar categoria..."
        emptyMessage="Nenhuma categoria ativa disponível para este contexto."
        footerAction={
          onRequestCreateCategory
            ? {
                label: 'Nova categoria personalizada',
                icon: 'plus-circle',
                onPress: onRequestCreateCategory,
              }
            : undefined
        }
      />
    </>
  );
}
