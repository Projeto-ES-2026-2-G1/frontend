import React, { useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type TextInput,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import {
  BottomSheetModal,
  FeedbackBanner,
  PrimaryButton,
  TextField,
} from '@shared/components';
import { colors, FontFamily, radius } from '@shared/constants';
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

export interface CategoryFormSheetMobileProps {
  visible: boolean;
  category?: Category | null;
  existingCategories: Category[];
  defaultContext?: CategoryContext;
  defaultTransactionType?: CategoryTransactionType;
  onClose: () => void;
  onSubmit: (payload: CategoryPayload) => Promise<void>;
}

export function CategoryFormSheetMobile({
  visible,
  category = null,
  existingCategories,
  defaultContext = 'COMPANY',
  defaultTransactionType = 'EXPENSE',
  onClose,
  onSubmit,
}: CategoryFormSheetMobileProps) {
  if (!visible) return null;

  return (
    <CategoryFormSheetContent
      key={`${category?.id ?? 'new'}-${defaultContext}-${defaultTransactionType}`}
      category={category}
      existingCategories={existingCategories}
      defaultContext={defaultContext}
      defaultTransactionType={defaultTransactionType}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

type CategoryFormSheetContentProps = Omit<CategoryFormSheetMobileProps, 'visible'>;

function CategoryFormSheetContent({
  category = null,
  existingCategories,
  defaultContext = 'COMPANY',
  defaultTransactionType = 'EXPENSE',
  onClose,
  onSubmit,
}: CategoryFormSheetContentProps) {
  const isEditing = Boolean(category);
  const nameRef = useRef<TextInput>(null);

  const [values, setValues] = useState<CategoryFormValues>(() =>
    toCategoryFormValues(category, defaultContext, defaultTransactionType)
  );
  const [errors, setErrors] = useState<CategoryFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateField<K extends keyof CategoryFormValues>(
    field: K,
    value: CategoryFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitError) setSubmitError(null);
  }

  async function handleSubmit() {
    if (isSubmitting) return;

    const validationErrors = validateCategoryForm(values, {
      existingCategories,
      editingCategoryId: category?.id ?? null,
    });
    setErrors(validationErrors);
    setSubmitError(null);

    if (hasCategoryFormErrors(validationErrors)) {
      if (validationErrors.name) {
        nameRef.current?.focus();
      }
      return;
    }

    setIsSubmitting(true);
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
    <BottomSheetModal
      visible
      onClose={onClose}
      title={isEditing ? 'Editar categoria' : 'Nova categoria personalizada'}
      subtitle={
        isEditing
          ? 'Atualize nome, tipo ou contexto desta categoria personalizada.'
          : 'Crie uma categoria personalizada para classificar seus lançamentos.'
      }
      locked={isSubmitting}
      footer={
        <View style={styles.footerRow}>
          <PrimaryButton
            title="Cancelar"
            variant="outline"
            onPress={onClose}
            disabled={isSubmitting}
            style={styles.footerButton}
          />
          <PrimaryButton
            title={isEditing ? 'Salvar alterações' : 'Criar categoria'}
            onPress={() => {
              void handleSubmit();
            }}
            loading={isSubmitting}
            style={styles.footerButtonPrimary}
          />
        </View>
      }
    >
      {submitError ? (
        <FeedbackBanner
          variant="error"
          message={submitError}
          onDismiss={() => setSubmitError(null)}
          style={styles.banner}
        />
      ) : null}

      <TextField
        ref={nameRef}
        label="Nome da categoria *"
        placeholder="Ex.: Consultoria, Embalagens, Assinaturas"
        value={values.name}
        onChangeText={(text) => updateField('name', text)}
        maxLength={CATEGORY_NAME_MAX_LENGTH}
        showCharCount
        returnKeyType="done"
        editable={!isSubmitting}
        error={errors.name}
        onSubmitEditing={() => {
          void handleSubmit();
        }}
      />

      <View style={styles.sectionBlock}>
        <Text style={styles.fieldLabel}>Tipo de lançamento *</Text>
        <View style={styles.optionRow}>
          <TouchableOpacity
            style={[
              styles.optionCard,
              values.transactionType === 'INCOME' && styles.optionCardIncome,
            ]}
            disabled={isSubmitting}
            onPress={() => updateField('transactionType', 'INCOME')}
            activeOpacity={0.8}
            accessibilityRole="radio"
            accessibilityState={{
              selected: values.transactionType === 'INCOME',
            }}
          >
            <Feather
              name="arrow-up-right"
              size={18}
              color={
                values.transactionType === 'INCOME'
                  ? colors.surface
                  : colors.success
              }
            />
            <Text
              style={[
                styles.optionTitle,
                values.transactionType === 'INCOME' && styles.optionTitleActive,
              ]}
            >
              Receita
            </Text>
            <Text
              style={[
                styles.optionHint,
                values.transactionType === 'INCOME' && styles.optionHintActive,
              ]}
            >
              Entradas financeiras
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.optionCard,
              values.transactionType === 'EXPENSE' && styles.optionCardExpense,
            ]}
            disabled={isSubmitting}
            onPress={() => updateField('transactionType', 'EXPENSE')}
            activeOpacity={0.8}
            accessibilityRole="radio"
            accessibilityState={{
              selected: values.transactionType === 'EXPENSE',
            }}
          >
            <Feather
              name="arrow-down-right"
              size={18}
              color={
                values.transactionType === 'EXPENSE'
                  ? colors.surface
                  : colors.danger
              }
            />
            <Text
              style={[
                styles.optionTitle,
                values.transactionType === 'EXPENSE' && styles.optionTitleActive,
              ]}
            >
              Despesa
            </Text>
            <Text
              style={[
                styles.optionHint,
                values.transactionType === 'EXPENSE' && styles.optionHintActive,
              ]}
            >
              Saídas e custos
            </Text>
          </TouchableOpacity>
        </View>
        {errors.transactionType ? (
          <Text style={styles.errorText}>{errors.transactionType}</Text>
        ) : null}
      </View>

      <View style={styles.sectionBlock}>
        <Text style={styles.fieldLabel}>Contexto *</Text>
        <View style={styles.optionRow}>
          <TouchableOpacity
            style={[
              styles.optionCard,
              values.context === 'COMPANY' && styles.optionCardPrimary,
            ]}
            disabled={isSubmitting}
            onPress={() => updateField('context', 'COMPANY')}
            activeOpacity={0.8}
            accessibilityRole="radio"
            accessibilityState={{ selected: values.context === 'COMPANY' }}
          >
            <Feather
              name="briefcase"
              size={18}
              color={
                values.context === 'COMPANY' ? colors.surface : colors.primary
              }
            />
            <Text
              style={[
                styles.optionTitle,
                values.context === 'COMPANY' && styles.optionTitleActive,
              ]}
            >
              Empresa
            </Text>
            <Text
              style={[
                styles.optionHint,
                values.context === 'COMPANY' && styles.optionHintActive,
              ]}
            >
              Uso comercial (PJ)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.optionCard,
              values.context === 'PERSONAL' && styles.optionCardPrimary,
            ]}
            disabled={isSubmitting}
            onPress={() => updateField('context', 'PERSONAL')}
            activeOpacity={0.8}
            accessibilityRole="radio"
            accessibilityState={{ selected: values.context === 'PERSONAL' }}
          >
            <Feather
              name="user"
              size={18}
              color={
                values.context === 'PERSONAL' ? colors.surface : colors.primary
              }
            />
            <Text
              style={[
                styles.optionTitle,
                values.context === 'PERSONAL' && styles.optionTitleActive,
              ]}
            >
              Pessoal
            </Text>
            <Text
              style={[
                styles.optionHint,
                values.context === 'PERSONAL' && styles.optionHintActive,
              ]}
            >
              Uso particular (PF)
            </Text>
          </TouchableOpacity>
        </View>
        {errors.context ? (
          <Text style={styles.errorText}>{errors.context}</Text>
        ) : null}
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  banner: {
    marginBottom: 16,
  },
  sectionBlock: {
    marginBottom: 18,
  },
  fieldLabel: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.primary,
    marginBottom: 8,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  optionCard: {
    flex: 1,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 4,
  },
  optionCardPrimary: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  optionCardIncome: {
    borderColor: colors.success,
    backgroundColor: colors.success,
  },
  optionCardExpense: {
    borderColor: colors.danger,
    backgroundColor: colors.danger,
  },
  optionTitle: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: colors.text,
    marginTop: 4,
  },
  optionTitleActive: {
    color: colors.surface,
  },
  optionHint: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    color: colors.textMuted,
  },
  optionHintActive: {
    color: 'rgba(255, 255, 255, 0.85)',
  },
  errorText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.danger,
    marginTop: 6,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  footerButton: {
    flex: 1,
  },
  footerButtonPrimary: {
    flex: 1.4,
  },
});
