import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BrandColors, FontFamily } from '@shared';
import { getCategoryErrorMessage } from '../../service';
import type {
  Category,
  CategoryContext,
  CategoryFormErrors,
  CategoryFormValues,
  CategoryPayload,
  CategoryTransactionType,
} from '../../types';
import {
  CATEGORY_NAME_MAX_LENGTH,
  hasCategoryFormErrors,
  toCategoryFormValues,
  toCategoryPayload,
  validateCategoryForm,
} from '../../validation';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BuildingIcon,
  CloseIcon,
  UserIcon,
} from './icons';

export interface CategoryFormModalProps {
  visible: boolean;
  /** Categoria personalizada em edição, ou `null` para criação. */
  category: Category | null;
  /** Contexto pré-selecionado ao criar uma nova categoria (acompanha a aba ativa). */
  defaultContext?: CategoryContext;
  /** Tipo pré-selecionado ao criar uma nova categoria. */
  defaultTransactionType?: CategoryTransactionType;
  /** Lista de categorias existentes para validar duplicidade no mesmo contexto. */
  existingCategories: Category[];
  onClose: () => void;
  onSubmit: (payload: CategoryPayload) => Promise<void>;
}

interface CategoryFormContentProps {
  category: Category | null;
  defaultContext: CategoryContext;
  defaultTransactionType: CategoryTransactionType;
  existingCategories: Category[];
  onClose: () => void;
  onSubmit: (payload: CategoryPayload) => Promise<void>;
  onBusyChange: (busy: boolean) => void;
}

function CategoryFormContent({
  category,
  defaultContext,
  defaultTransactionType,
  existingCategories,
  onClose,
  onSubmit,
  onBusyChange,
}: CategoryFormContentProps) {
  const isEditing = category !== null;

  const [values, setValues] = useState<CategoryFormValues>(() =>
    toCategoryFormValues(category, defaultContext, defaultTransactionType)
  );
  const [errors, setErrors] = useState<CategoryFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nameFocused, setNameFocused] = useState(false);

  useEffect(() => {
    onBusyChange(isSubmitting);
    return () => onBusyChange(false);
  }, [isSubmitting, onBusyChange]);

  function handleChange<K extends keyof CategoryFormValues>(
    field: K,
    value: CategoryFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (submitError) {
      setSubmitError(null);
    }
  }

  async function handleSave() {
    const nextErrors = validateCategoryForm(values, {
      existingCategories,
      editingCategoryId: category?.id ?? null,
    });
    setErrors(nextErrors);

    if (hasCategoryFormErrors(nextErrors)) {
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await onSubmit(toCategoryPayload(values));
      onClose();
    } catch (error) {
      setSubmitError(getCategoryErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <View style={styles.backdrop}>
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityLabel="Fechar formulário de categoria"
        onPress={() => {
          if (!isSubmitting) onClose();
        }}
      />

      <View style={styles.modalCard} accessibilityViewIsModal>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>
              {isEditing ? 'Editar categoria personalizada' : 'Nova categoria personalizada'}
            </Text>
            <Text style={styles.subtitle}>
              {isEditing
                ? 'Atualize o nome, o tipo ou o contexto da categoria selecionada.'
                : 'Crie uma categoria personalizada para usar em lançamentos e filtros.'}
            </Text>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.closeButton,
              pressed && styles.closeButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Fechar modal"
            disabled={isSubmitting}
            onPress={onClose}
          >
            <CloseIcon size={18} color={BrandColors.textSoft} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.formScroll}
          contentContainerStyle={styles.formContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
        >
          {submitError && (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={styles.errorBannerText}>{submitError}</Text>
            </View>
          )}

          {/* Nome da categoria */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Nome da categoria <Text style={styles.requiredMark}>*</Text>
            </Text>
            <TextInput
              style={[
                styles.input,
                nameFocused && styles.inputFocused,
                Boolean(errors.name) && styles.inputError,
              ]}
              placeholder="Ex.: Consultoria, Embalagens, Academia"
              placeholderTextColor="rgba(91, 102, 96, 0.72)"
              maxLength={CATEGORY_NAME_MAX_LENGTH}
              value={values.name}
              onChangeText={(text) => handleChange('name', text)}
              onFocus={() => setNameFocused(true)}
              onBlur={() => setNameFocused(false)}
              editable={!isSubmitting}
              accessibilityLabel="Nome da categoria"
            />
            {errors.name ? (
              <Text style={styles.fieldError}>{errors.name}</Text>
            ) : (
              <Text style={styles.helperText}>
                Obrigatório · até {CATEGORY_NAME_MAX_LENGTH} caracteres
              </Text>
            )}
          </View>

          {/* Tipo: Receita ou Despesa */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Tipo <Text style={styles.requiredMark}>*</Text>
            </Text>
            <View style={styles.optionsRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.optionCard,
                  values.transactionType === 'INCOME' && styles.optionCardIncomeSelected,
                  pressed && !isSubmitting && styles.optionCardPressed,
                ]}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: values.transactionType === 'INCOME',
                  disabled: isSubmitting,
                }}
                disabled={isSubmitting}
                onPress={() => handleChange('transactionType', 'INCOME')}
              >
                <View
                  style={[
                    styles.optionIconBadge,
                    values.transactionType === 'INCOME'
                      ? styles.optionIconBadgeIncome
                      : styles.optionIconBadgeNeutral,
                  ]}
                >
                  <ArrowDownIcon
                    size={16}
                    color={
                      values.transactionType === 'INCOME'
                        ? BrandColors.toReceiveText
                        : BrandColors.textSoft
                    }
                  />
                </View>
                <View style={styles.optionTextBlock}>
                  <Text
                    style={[
                      styles.optionTitle,
                      values.transactionType === 'INCOME' && styles.optionTitleIncome,
                    ]}
                  >
                    Receita
                  </Text>
                  <Text style={styles.optionHint}>Entradas e recebimentos</Text>
                </View>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.optionCard,
                  values.transactionType === 'EXPENSE' && styles.optionCardExpenseSelected,
                  pressed && !isSubmitting && styles.optionCardPressed,
                ]}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: values.transactionType === 'EXPENSE',
                  disabled: isSubmitting,
                }}
                disabled={isSubmitting}
                onPress={() => handleChange('transactionType', 'EXPENSE')}
              >
                <View
                  style={[
                    styles.optionIconBadge,
                    values.transactionType === 'EXPENSE'
                      ? styles.optionIconBadgeExpense
                      : styles.optionIconBadgeNeutral,
                  ]}
                >
                  <ArrowUpIcon
                    size={16}
                    color={
                      values.transactionType === 'EXPENSE'
                        ? BrandColors.toPayText
                        : BrandColors.textSoft
                    }
                  />
                </View>
                <View style={styles.optionTextBlock}>
                  <Text
                    style={[
                      styles.optionTitle,
                      values.transactionType === 'EXPENSE' && styles.optionTitleExpense,
                    ]}
                  >
                    Despesa
                  </Text>
                  <Text style={styles.optionHint}>Saídas, compras e contas</Text>
                </View>
              </Pressable>
            </View>
            {errors.transactionType && (
              <Text style={styles.fieldError}>{errors.transactionType}</Text>
            )}
          </View>

          {/* Contexto: Empresa ou Pessoal */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Contexto <Text style={styles.requiredMark}>*</Text>
            </Text>
            <View style={styles.optionsRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.optionCard,
                  values.context === 'COMPANY' && styles.optionCardContextSelected,
                  pressed && !isSubmitting && styles.optionCardPressed,
                ]}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: values.context === 'COMPANY',
                  disabled: isSubmitting,
                }}
                disabled={isSubmitting}
                onPress={() => handleChange('context', 'COMPANY')}
              >
                <View
                  style={[
                    styles.optionIconBadge,
                    values.context === 'COMPANY'
                      ? styles.optionIconBadgeContext
                      : styles.optionIconBadgeNeutral,
                  ]}
                >
                  <BuildingIcon
                    size={16}
                    color={
                      values.context === 'COMPANY'
                        ? BrandColors.darkGreen
                        : BrandColors.textSoft
                    }
                  />
                </View>
                <View style={styles.optionTextBlock}>
                  <Text
                    style={[
                      styles.optionTitle,
                      values.context === 'COMPANY' && styles.optionTitleContext,
                    ]}
                  >
                    Empresa
                  </Text>
                  <Text style={styles.optionHint}>Movimentações do negócio</Text>
                </View>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.optionCard,
                  values.context === 'PERSONAL' && styles.optionCardContextSelected,
                  pressed && !isSubmitting && styles.optionCardPressed,
                ]}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: values.context === 'PERSONAL',
                  disabled: isSubmitting,
                }}
                disabled={isSubmitting}
                onPress={() => handleChange('context', 'PERSONAL')}
              >
                <View
                  style={[
                    styles.optionIconBadge,
                    values.context === 'PERSONAL'
                      ? styles.optionIconBadgeContext
                      : styles.optionIconBadgeNeutral,
                  ]}
                >
                  <UserIcon
                    size={16}
                    color={
                      values.context === 'PERSONAL'
                        ? BrandColors.darkGreen
                        : BrandColors.textSoft
                    }
                  />
                </View>
                <View style={styles.optionTextBlock}>
                  <Text
                    style={[
                      styles.optionTitle,
                      values.context === 'PERSONAL' && styles.optionTitleContext,
                    ]}
                  >
                    Pessoal
                  </Text>
                  <Text style={styles.optionHint}>Finanças pessoais</Text>
                </View>
              </Pressable>
            </View>
            {errors.context && <Text style={styles.fieldError}>{errors.context}</Text>}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.secondaryButtonPressed,
            ]}
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={onClose}
          >
            <Text style={styles.secondaryButtonText}>Cancelar</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && !isSubmitting && styles.primaryButtonPressed,
              isSubmitting && styles.primaryButtonDisabled,
            ]}
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={handleSave}
          >
            {isSubmitting && (
              <ActivityIndicator size="small" color={BrandColors.white} />
            )}
            <Text style={styles.primaryButtonText}>
              {isSubmitting
                ? 'Salvando...'
                : isEditing
                  ? 'Salvar alterações'
                  : 'Criar categoria'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/**
 * Modal de criação e edição de categoria personalizada (F4.6).
 */
export function CategoryFormModal({
  visible,
  category,
  defaultContext = 'COMPANY',
  defaultTransactionType = 'EXPENSE',
  existingCategories,
  onClose,
  onSubmit,
}: CategoryFormModalProps) {
  const busyRef = useRef(false);

  const handleBusyChange = useCallback((busy: boolean) => {
    busyRef.current = busy;
  }, []);

  const handleRequestClose = useCallback(() => {
    if (!busyRef.current) {
      onClose();
    }
  }, [onClose]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleRequestClose}
    >
      {visible && (
        <CategoryFormContent
          key={category?.id ?? `new-category-${defaultContext}-${defaultTransactionType}`}
          category={category}
          defaultContext={defaultContext}
          defaultTransactionType={defaultTransactionType}
          existingCategories={existingCategories}
          onClose={onClose}
          onSubmit={onSubmit}
          onBusyChange={handleBusyChange}
        />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 42, 32, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '90%',
    borderRadius: 22,
    backgroundColor: BrandColors.white,
    padding: 24,
    gap: 18,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: FontFamily.title,
    fontSize: 22,
    color: BrandColors.darkGreen,
  },
  subtitle: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    lineHeight: 20,
    color: BrandColors.textSoft,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonPressed: {
    backgroundColor: BrandColors.lightGray,
  },

  formScroll: {
    flexShrink: 1,
  },
  formContent: {
    gap: 18,
    paddingBottom: 4,
  },
  errorBanner: {
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: BrandColors.toPayBg,
  },
  errorBannerText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
    color: BrandColors.toPayText,
  },

  fieldGroup: {
    gap: 8,
  },
  label: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  requiredMark: {
    color: BrandColors.toPayText,
  },
  input: {
    height: 46,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    borderRadius: 12,
    backgroundColor: BrandColors.white,
    fontFamily: FontFamily.body,
    fontSize: 15,
    color: BrandColors.text,
  },
  inputFocused: {
    borderColor: BrandColors.darkGreen,
    boxShadow: '0 0 0 3px rgba(151, 191, 138, 0.4)',
  },
  inputError: {
    borderColor: BrandColors.toPayText,
  },
  helperText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  fieldError: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: BrandColors.toPayText,
  },

  optionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  optionCard: {
    flexGrow: 1,
    flexBasis: 210,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
  },
  optionCardPressed: {
    opacity: 0.9,
  },
  optionCardIncomeSelected: {
    borderColor: BrandColors.toReceiveText,
    backgroundColor: '#F3FAF1',
  },
  optionCardExpenseSelected: {
    borderColor: BrandColors.toPayText,
    backgroundColor: '#FDF4F3',
  },
  optionCardContextSelected: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: '#F1F7EE',
  },
  optionIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  optionIconBadgeNeutral: {
    backgroundColor: BrandColors.lightGray,
  },
  optionIconBadgeIncome: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  optionIconBadgeExpense: {
    backgroundColor: BrandColors.toPayBg,
  },
  optionIconBadgeContext: {
    backgroundColor: '#DCEBD6',
  },
  optionTextBlock: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  optionTitle: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  optionTitleIncome: {
    color: BrandColors.toReceiveText,
  },
  optionTitleExpense: {
    color: BrandColors.toPayText,
  },
  optionTitleContext: {
    color: BrandColors.darkGreen,
  },
  optionHint: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },

  footer: {
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: BrandColors.lightGray,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 10,
  },
  secondaryButton: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.white,
  },
  secondaryButtonPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  secondaryButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  primaryButton: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: BrandColors.darkGreen,
  },
  primaryButtonPressed: {
    backgroundColor: BrandColors.greenHover,
  },
  primaryButtonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.white,
  },
});
