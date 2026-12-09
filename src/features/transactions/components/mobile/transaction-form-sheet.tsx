import React, { useMemo, useRef, useState } from 'react';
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
import { AccountPickerMobile } from '@features/accounts/components/mobile/account-picker';
import { useAccounts } from '@features/accounts/context';
import { CategoryFormSheetMobile } from '@features/categories/components/mobile/category-form-sheet';
import { CategoryPickerMobile } from '@features/categories/components/mobile/category-picker';
import { useCategories } from '@features/categories/context';
import type { Category, CategoryPayload } from '@features/categories/types';
import { useCompanies } from '@features/companies/context';
import { useTransactions } from '../../context';
import { getTransactionErrorMessage } from '../../service';
import type {
  FinancialTransaction,
  TransactionContext,
  TransactionFormErrors,
  TransactionFormValues,
  TransactionType,
} from '../../types';
import {
  formatDateInputMask,
  formatDatePtBr,
  getTodayIsoDate,
  hasTransactionFormErrors,
  PAYMENT_METHOD_OPTIONS,
  sanitizePositiveAmountInput,
  toTransactionFormValues,
  toTransactionPayload,
  TRANSACTION_DESCRIPTION_MAX_LENGTH,
  TRANSACTION_PAYMENT_METHOD_MAX_LENGTH,
  validateTransactionForm,
} from '../../validation';

export interface TransactionFormSheetMobileProps {
  visible: boolean;
  transaction?: FinancialTransaction | null;
  defaultType?: TransactionType;
  defaultContext?: TransactionContext;
  defaultBankAccountId?: string | null;
  onClose: () => void;
  onSaved?: (saved: FinancialTransaction, isEditing: boolean) => void;
}

export function TransactionFormSheetMobile({
  visible,
  transaction = null,
  defaultType = 'EXPENSE',
  defaultContext = 'COMPANY',
  defaultBankAccountId = null,
  onClose,
  onSaved,
}: TransactionFormSheetMobileProps) {
  if (!visible) return null;

  return (
    <TransactionFormSheetContent
      key={`${transaction?.id ?? 'new'}-${defaultType}-${defaultContext}-${defaultBankAccountId ?? 'auto'}`}
      transaction={transaction}
      defaultType={defaultType}
      defaultContext={defaultContext}
      defaultBankAccountId={defaultBankAccountId}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

type TransactionFormSheetContentProps = Omit<
  TransactionFormSheetMobileProps,
  'visible'
>;

function TransactionFormSheetContent({
  transaction = null,
  defaultType = 'EXPENSE',
  defaultContext = 'COMPANY',
  defaultBankAccountId = null,
  onClose,
  onSaved,
}: TransactionFormSheetContentProps) {
  const isEditing = Boolean(transaction);
  const { createTransaction, updateTransaction } = useTransactions();
  const { getAccountsByContext } = useAccounts();
  const { categories, getSelectableCategories, createCategory } = useCategories();
  const { activeCompanyId } = useCompanies();

  const amountRef = useRef<TextInput>(null);
  const dateRef = useRef<TextInput>(null);
  const descriptionRef = useRef<TextInput>(null);

  const [values, setValues] = useState<TransactionFormValues>(() => {
    const initialContext = transaction?.context ?? defaultContext;
    const initialType = transaction?.type ?? defaultType;
    const contextAccounts = getAccountsByContext(
      initialContext,
      initialContext === 'COMPANY' ? activeCompanyId : null
    );
    const resolvedAccountId =
      transaction?.bankAccountId ??
      (defaultBankAccountId &&
      contextAccounts.some((a) => a.id === defaultBankAccountId)
        ? defaultBankAccountId
        : contextAccounts[0]?.id ?? '');

    const base = toTransactionFormValues(transaction, {
      type: initialType,
      context: initialContext,
      bankAccountId: resolvedAccountId,
    });

    if (!transaction) {
      const directCats = getSelectableCategories({
        context: initialContext,
        transactionType: initialType,
      });
      if (directCats.length === 1) {
        return {
          ...base,
          category: directCats[0].name,
          categoryType: directCats[0].origin,
        };
      }
    }

    return base;
  });

  const [errors, setErrors] = useState<TransactionFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createCategoryOpen, setCreateCategoryOpen] = useState(false);

  const selectedCategoryId = useMemo(() => {
    const targetName = values.category.trim().toLowerCase();
    if (!targetName) return null;
    const matched =
      categories.find(
        (cat) =>
          cat.context === values.context &&
          cat.name.trim().toLowerCase() === targetName
      ) ??
      categories.find(
        (cat) => cat.name.trim().toLowerCase() === targetName
      );
    return matched?.id ?? null;
  }, [categories, values.category, values.context]);

  function updateField<K extends keyof TransactionFormValues>(
    field: K,
    value: TransactionFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (field in errors) {
      setErrors((prev) => ({
        ...prev,
        [field as keyof TransactionFormErrors]: undefined,
      }));
    }
    if (submitError) setSubmitError(null);
  }

  function handleSelectType(nextType: TransactionType) {
    setValues((prev) => {
      const matchingCats = getSelectableCategories({
        context: prev.context,
        transactionType: nextType,
      });
      const fallbackCats =
        matchingCats.length > 0
          ? matchingCats
          : getSelectableCategories({ context: prev.context });
      const currentName = prev.category.trim().toLowerCase();
      const keptCategory = fallbackCats.find(
        (c) => c.name.trim().toLowerCase() === currentName
      );

      return {
        ...prev,
        type: nextType,
        paymentMethod: nextType === 'INCOME' ? '' : prev.paymentMethod,
        category: keptCategory
          ? keptCategory.name
          : matchingCats.length === 1
            ? matchingCats[0].name
            : '',
        categoryType: keptCategory
          ? keptCategory.origin
          : matchingCats.length === 1
            ? matchingCats[0].origin
            : 'STANDARD',
      };
    });
    setErrors((prev) => ({
      ...prev,
      type: undefined,
      category: undefined,
      paymentMethod: undefined,
    }));
    if (submitError) setSubmitError(null);
  }

  function handleSelectContext(nextContext: TransactionContext) {
    const nextAccounts = getAccountsByContext(
      nextContext,
      nextContext === 'COMPANY' ? activeCompanyId : null
    );
    const nextAccountId = nextAccounts[0]?.id ?? '';

    setValues((prev) => {
      const directCats = getSelectableCategories({
        context: nextContext,
        transactionType: prev.type,
      });
      const contextCats = getSelectableCategories({ context: nextContext });
      const currentName = prev.category.trim().toLowerCase();
      const keptCategory = contextCats.find(
        (c) => c.name.trim().toLowerCase() === currentName
      );

      return {
        ...prev,
        context: nextContext,
        bankAccountId: nextAccountId,
        category: keptCategory
          ? keptCategory.name
          : directCats.length === 1
            ? directCats[0].name
            : '',
        categoryType: keptCategory
          ? keptCategory.origin
          : directCats.length === 1
            ? directCats[0].origin
            : 'STANDARD',
      };
    });
    setErrors((prev) => ({
      ...prev,
      context: undefined,
      bankAccountId: undefined,
      category: undefined,
    }));
    if (submitError) setSubmitError(null);
  }

  function handleSelectCategory(_categoryId: string, category?: Category) {
    if (!category) return;
    setValues((prev) => ({
      ...prev,
      category: category.name,
      categoryType: category.origin,
    }));
    setErrors((prev) => ({ ...prev, category: undefined }));
    if (submitError) setSubmitError(null);
  }

  async function handleCreateInlineCategory(payload: CategoryPayload) {
    const created = await createCategory(payload);
    const nextContextAccounts =
      created.context !== values.context
        ? getAccountsByContext(
            created.context,
            created.context === 'COMPANY' ? activeCompanyId : null
          )
        : null;

    setValues((prev) => ({
      ...prev,
      context: created.context,
      type: created.transactionType,
      category: created.name,
      categoryType: created.origin,
      paymentMethod:
        created.transactionType === 'INCOME' ? '' : prev.paymentMethod,
      bankAccountId: nextContextAccounts
        ? nextContextAccounts[0]?.id ?? ''
        : prev.bankAccountId,
    }));
    setErrors((prev) => ({ ...prev, category: undefined }));
  }

  async function handleSubmit() {
    if (isSubmitting) return;

    const validationErrors = validateTransactionForm(values);
    setErrors(validationErrors);
    setSubmitError(null);

    if (hasTransactionFormErrors(validationErrors)) {
      if (validationErrors.amount) {
        amountRef.current?.focus();
      } else if (validationErrors.date) {
        dateRef.current?.focus();
      } else if (validationErrors.description) {
        descriptionRef.current?.focus();
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = toTransactionPayload(values);
      const saved =
        isEditing && transaction
          ? await updateTransaction(transaction, payload)
          : await createTransaction(payload);
      onSaved?.(saved, isEditing);
      onClose();
    } catch (error) {
      setSubmitError(getTransactionErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  const isExpense = values.type === 'EXPENSE';

  return (
    <>
      <BottomSheetModal
        visible
        onClose={onClose}
        title={
          isEditing
            ? 'Editar lançamento'
            : isExpense
              ? 'Registrar despesa'
              : 'Registrar receita'
        }
        subtitle={
          isEditing
            ? 'Atualize os dados da movimentação selecionada.'
            : 'Preencha os detalhes para atualizar seu saldo automaticamente.'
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
              title={
                isEditing
                  ? 'Salvar alterações'
                  : isExpense
                    ? 'Salvar despesa'
                    : 'Salvar receita'
              }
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

        {/* Tipo: Receita ou Despesa */}
        <View style={styles.sectionBlock}>
          <Text style={styles.fieldLabel}>Tipo de lançamento *</Text>
          <View style={styles.optionRow}>
            <TouchableOpacity
              style={[
                styles.optionCard,
                values.type === 'INCOME' && styles.optionCardIncome,
              ]}
              disabled={isSubmitting}
              onPress={() => handleSelectType('INCOME')}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected: values.type === 'INCOME' }}
            >
              <Feather
                name="arrow-up-right"
                size={17}
                color={
                  values.type === 'INCOME' ? colors.surface : colors.success
                }
              />
              <Text
                style={[
                  styles.optionTitle,
                  values.type === 'INCOME' && styles.optionTitleActive,
                ]}
              >
                Receita
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.optionCard,
                values.type === 'EXPENSE' && styles.optionCardExpense,
              ]}
              disabled={isSubmitting}
              onPress={() => handleSelectType('EXPENSE')}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected: values.type === 'EXPENSE' }}
            >
              <Feather
                name="arrow-down-right"
                size={17}
                color={
                  values.type === 'EXPENSE' ? colors.surface : colors.danger
                }
              />
              <Text
                style={[
                  styles.optionTitle,
                  values.type === 'EXPENSE' && styles.optionTitleActive,
                ]}
              >
                Despesa
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Contexto: Empresa ou Pessoal */}
        <View style={styles.sectionBlock}>
          <Text style={styles.fieldLabel}>Contexto *</Text>
          <View style={styles.optionRow}>
            <TouchableOpacity
              style={[
                styles.optionCard,
                values.context === 'COMPANY' && styles.optionCardPrimary,
              ]}
              disabled={isSubmitting}
              onPress={() => handleSelectContext('COMPANY')}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected: values.context === 'COMPANY' }}
            >
              <Feather
                name="briefcase"
                size={17}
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
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.optionCard,
                values.context === 'PERSONAL' && styles.optionCardPrimary,
              ]}
              disabled={isSubmitting}
              onPress={() => handleSelectContext('PERSONAL')}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected: values.context === 'PERSONAL' }}
            >
              <Feather
                name="user"
                size={17}
                color={
                  values.context === 'PERSONAL'
                    ? colors.surface
                    : colors.primary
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
            </TouchableOpacity>
          </View>
        </View>

        <TextField
          ref={amountRef}
          label="Valor *"
          prefix="R$"
          placeholder="0,00"
          value={values.amount}
          onChangeText={(text) =>
            updateField('amount', sanitizePositiveAmountInput(text))
          }
          keyboardType="decimal-pad"
          returnKeyType="next"
          editable={!isSubmitting}
          error={errors.amount}
          onSubmitEditing={() => dateRef.current?.focus()}
        />

        <TextField
          ref={dateRef}
          label="Data *"
          placeholder="DD/MM/AAAA"
          value={values.date}
          onChangeText={(text) =>
            updateField('date', formatDateInputMask(text))
          }
          keyboardType="number-pad"
          maxLength={10}
          returnKeyType="next"
          editable={!isSubmitting}
          error={errors.date}
          onSubmitEditing={() => descriptionRef.current?.focus()}
          rightAccessory={
            <TouchableOpacity
              style={styles.todayChip}
              disabled={isSubmitting}
              onPress={() =>
                updateField('date', formatDatePtBr(getTodayIsoDate()))
              }
              activeOpacity={0.75}
              accessibilityRole="button"
            >
              <Text style={styles.todayChipText}>Hoje</Text>
            </TouchableOpacity>
          }
        />

        <CategoryPickerMobile
          label="Categoria *"
          value={selectedCategoryId}
          onChange={handleSelectCategory}
          context={values.context}
          transactionType={values.type}
          fallbackToContextCategories
          disabled={isSubmitting}
          error={errors.category}
          onRequestCreateCategory={() => setCreateCategoryOpen(true)}
        />

        <AccountPickerMobile
          label="Conta financeira"
          value={values.bankAccountId || null}
          onChange={(accountId) =>
            updateField('bankAccountId', accountId ?? '')
          }
          context={values.context}
          companyId={values.context === 'COMPANY' ? activeCompanyId : null}
          placeholder="Conta padrão do contexto"
          helperText="Opcional — se vazio, vincula à conta padrão do contexto."
          disabled={isSubmitting}
          error={errors.bankAccountId}
          onBeforeNavigate={onClose}
        />

        <TextField
          ref={descriptionRef}
          label="Descrição *"
          placeholder={
            isExpense
              ? 'Ex.: Compra de insumos, Conta de energia'
              : 'Ex.: Venda de serviço, Pagamento cliente'
          }
          value={values.description}
          onChangeText={(text) => updateField('description', text)}
          maxLength={TRANSACTION_DESCRIPTION_MAX_LENGTH}
          showCharCount
          returnKeyType="done"
          editable={!isSubmitting}
          error={errors.description}
        />

        {isExpense ? (
          <View style={styles.sectionBlock}>
            <Text style={styles.fieldLabel}>
              Forma de pagamento (opcional)
            </Text>
            <View style={styles.paymentChips}>
              {PAYMENT_METHOD_OPTIONS.map((option) => {
                const selected = values.paymentMethod === option;
                return (
                  <TouchableOpacity
                    key={option}
                    style={[
                      styles.paymentChip,
                      selected && styles.paymentChipSelected,
                    ]}
                    disabled={isSubmitting}
                    onPress={() =>
                      updateField('paymentMethod', selected ? '' : option)
                    }
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Text
                      style={[
                        styles.paymentChipText,
                        selected && styles.paymentChipTextSelected,
                      ]}
                    >
                      {option}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextField
              label="Outra forma de pagamento"
              placeholder="Ou digite livremente (ex.: Vale, TED)"
              value={values.paymentMethod}
              onChangeText={(text) => updateField('paymentMethod', text)}
              maxLength={TRANSACTION_PAYMENT_METHOD_MAX_LENGTH}
              showCharCount
              editable={!isSubmitting}
              error={errors.paymentMethod}
              containerStyle={styles.customPaymentInput}
            />
          </View>
        ) : null}
      </BottomSheetModal>

      <CategoryFormSheetMobile
        visible={createCategoryOpen}
        existingCategories={categories}
        defaultContext={values.context}
        defaultTransactionType={values.type}
        onClose={() => setCreateCategoryOpen(false)}
        onSubmit={handleCreateInlineCategory}
      />
    </>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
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
  },
  optionTitleActive: {
    color: colors.surface,
  },
  todayChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.primaryTint,
  },
  todayChipText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
    color: colors.primary,
  },
  paymentChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  paymentChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  paymentChipSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  paymentChipText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.text,
  },
  paymentChipTextSelected: {
    fontFamily: FontFamily.bodyBold,
    color: colors.surface,
  },
  customPaymentInput: {
    marginBottom: 0,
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
