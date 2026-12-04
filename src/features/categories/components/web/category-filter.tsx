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
import { useCategories } from '../../context';
import type { CategoryContext, CategoryTransactionType } from '../../types';
import {
  getCategoryContextLabel,
  getCategoryOriginLabel,
  getCategoryTransactionTypeLabel,
} from '../../validation';
import { CheckIcon, ChevronDownIcon, TagIcon } from './icons';

export interface CategoryFilterProps {
  /** ID da categoria selecionada ou `'ALL'` para exibir todas. */
  value: string;
  onChange: (categoryId: string) => void;
  context?: CategoryContext | 'ALL';
  transactionType?: CategoryTransactionType | 'ALL';
  fullWidth?: boolean;
}

/**
 * Filtro reutilizável de categorias para o histórico e fluxo de caixa (#56).
 * Lista apenas categorias padrão ativas (checklist da Página 3) + personalizadas.
 */
export function CategoryFilter({
  value,
  onChange,
  context = 'ALL',
  transactionType = 'ALL',
  fullWidth = false,
}: CategoryFilterProps) {
  const { getSelectableCategories } = useCategories();
  const [open, setOpen] = useState(false);

  const options = useMemo(
    () => getSelectableCategories({ context, transactionType }),
    [getSelectableCategories, context, transactionType]
  );

  const selected = useMemo(
    () => (value === 'ALL' ? null : options.find((item) => item.id === value) ?? null),
    [options, value]
  );

  return (
    <>
      <Pressable
        style={({ pressed }) => [
          styles.trigger,
          fullWidth && styles.triggerFullWidth,
          selected && styles.triggerActive,
          pressed && styles.triggerPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={
          selected ? `Filtrar categoria: ${selected.name}` : 'Filtrar por categoria'
        }
        onPress={() => setOpen(true)}
      >
        <TagIcon
          size={15}
          color={selected ? BrandColors.darkGreen : BrandColors.textSoft}
        />
        <Text
          numberOfLines={1}
          style={[styles.triggerText, selected && styles.triggerTextActive]}
        >
          {selected ? selected.name : 'Todas as categorias'}
        </Text>
        <ChevronDownIcon size={15} color={BrandColors.textSoft} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Fechar filtro de categorias"
            onPress={() => setOpen(false)}
          />

          <View style={styles.popover} accessibilityViewIsModal>
            <Text style={styles.popoverTitle}>Filtrar por categoria</Text>

            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator
            >
              <Pressable
                style={({ pressed }) => [
                  styles.optionRow,
                  value === 'ALL' && styles.optionRowSelected,
                  pressed && value !== 'ALL' && styles.optionRowPressed,
                ]}
                accessibilityRole="button"
                onPress={() => {
                  onChange('ALL');
                  setOpen(false);
                }}
              >
                <Text
                  style={[
                    styles.optionName,
                    value === 'ALL' && styles.optionNameSelected,
                  ]}
                >
                  Todas as categorias
                </Text>
                {value === 'ALL' && (
                  <CheckIcon size={16} color={BrandColors.darkGreen} />
                )}
              </Pressable>

              {options.map((category) => {
                const isSelected = category.id === value;
                return (
                  <Pressable
                    key={category.id}
                    style={({ pressed }) => [
                      styles.optionRow,
                      isSelected && styles.optionRowSelected,
                      pressed && !isSelected && styles.optionRowPressed,
                    ]}
                    accessibilityRole="button"
                    onPress={() => {
                      onChange(category.id);
                      setOpen(false);
                    }}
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
                        {getCategoryContextLabel(category.context)} ·{' '}
                        {getCategoryTransactionTypeLabel(category.transactionType)} ·{' '}
                        {getCategoryOriginLabel(category.origin)}
                      </Text>
                    </View>
                    {isSelected && (
                      <CheckIcon size={16} color={BrandColors.darkGreen} />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    height: 40,
    paddingHorizontal: 13,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 190,
  },
  triggerFullWidth: {
    width: '100%',
  },
  triggerActive: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: '#F3FAF1',
  },
  triggerPressed: {
    opacity: 0.9,
  },
  triggerText: {
    flex: 1,
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: BrandColors.text,
  },
  triggerTextActive: {
    fontFamily: FontFamily.bodyBold,
    color: BrandColors.darkGreen,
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
    maxWidth: 400,
    maxHeight: '78%',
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
  popoverTitle: {
    fontFamily: FontFamily.title,
    fontSize: 17,
    color: BrandColors.darkGreen,
  },
  list: {
    flexShrink: 1,
  },
  listContent: {
    gap: 5,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 11,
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
});
