import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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
import { AccountSelector } from '@features/accounts/components/web/account-selector';
import { useAccounts } from '@features/accounts/context';
import type { BankAccount } from '@features/accounts/types';
import { CategoryFormModal } from '@features/categories/components/web/category-form-modal';
import { CategorySelector } from '@features/categories/components/web/category-selector';
import { useCategories } from '@features/categories/context';
import type { Category, CategoryPayload } from '@features/categories/types';
import { useCompanies } from '@features/companies/context';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BuildingIcon,
  CloseIcon,
  UserIcon,
} from '@features/categories/components/web/icons';
import { useTransactions } from '../../context';
import { getTransactionErrorMessage } from '../../service';
import type {
  FinancialTransaction,
  TransactionContext,
  TransactionFormErrors,
  TransactionFormValues,
  TransactionPayload,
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

export interface TransactionFormModalProps {
  visible: boolean;
  /** Lançamento em edição, ou `null` para criação. */
  transaction?: FinancialTransaction | null;
  defaultType?: TransactionType;
  defaultContext?: TransactionContext;
  defaultBankAccountId?: string | null;
  /** Lista opcional de contas compatível com o contrato extensível da F5.1 (#50). */
  accounts?: BankAccount[];
  onClose: () => void;
  onSubmit?: (
    payload: TransactionPayload,
    existing?: FinancialTransaction | null
  ) => Promise<void>;
}

interface TransactionFormContentProps {
  transaction: FinancialTransaction | null;
  defaultType: TransactionType;
  defaultContext: TransactionContext;
  defaultBankAccountId: string | null;
  accountsProp?: BankAccount[];
  onClose: () => void;
  onSubmit?: (
    payload: TransactionPayload,
    existing?: FinancialTransaction | null
  ) => Promise<void>;
  onBusyChange: (busy: boolean) => void;
}

function resolveDefaultAccountIdForContext(
  accounts: BankAccount[],
  context: TransactionContext,
  preferredId?: string | null,
  activeCompanyId?: string | null
): string {
  const compatible = accounts.filter((account) => account.context === context);
  if (compatible.length === 0) {
    return '';
  }

  if (preferredId) {
    const preferred = compatible.find((account) => account.id === preferredId);
    if (preferred) {
      return preferred.id;
    }
  }

  if (context === 'COMPANY' && activeCompanyId) {
    const companySpecific = compatible.find(
      (account) => account.companyId === activeCompanyId
    );
    if (companySpecific) {
      return companySpecific.id;
    }
  }

  return compatible[0].id;
}

function TransactionFormContent({
  transaction,
  defaultType,
  defaultContext,
  defaultBankAccountId,
  accountsProp,
  onClose,
  onSubmit,
  onBusyChange,
}: TransactionFormContentProps) {
  const isEditing = transaction !== null;
  const { accounts: contextAccounts } = useAccounts();
  const { activeCompany } = useCompanies();
  const {
    categories,
    createCategory,
    getSelectableCategories,
  } = useCategories();
  const { createTransaction, updateTransaction } = useTransactions();

  const effectiveAccounts = accountsProp ?? contextAccounts;

  const [values, setValues] = useState<TransactionFormValues>(() => {
    const initialContext = transaction?.context ?? defaultContext;
    const initialBankAccountId =
      transaction?.bankAccountId ??
      resolveDefaultAccountIdForContext(
        effectiveAccounts,
        initialContext,
        defaultBankAccountId,
        activeCompany?.id ?? null
      );

    const base = toTransactionFormValues(transaction, {
      type: defaultType,
      context: initialContext,
      bankAccountId: initialBankAccountId,
    });

    if (transaction) {
      return base;
    }

    const matchingCategories = getSelectableCategories({
      context: initialContext,
      transactionType: defaultType,
    });
    if (matchingCategories.length === 1) {
      return {
        ...base,
        category: matchingCategories[0].name,
        categoryType: matchingCategories[0].origin,
      };
    }

    return base;
  });

  const [errors, setErrors] = useState<TransactionFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [focusedField, setFocusedField] = useState<
    keyof TransactionFormValues | null
  >(null);
  const [createCategoryOpen, setCreateCategoryOpen] = useState(false);

  useEffect(() => {
    onBusyChange(isSubmitting);
    return () => onBusyChange(false);
  }, [isSubmitting, onBusyChange]);

  const resolvedBankAccountId = useMemo(
    () =>
      values.bankAccountId ||
      resolveDefaultAccountIdForContext(
        effectiveAccounts,
        values.context,
        defaultBankAccountId,
        activeCompany?.id ?? null
      ),
    [
      activeCompany?.id,
      defaultBankAccountId,
      effectiveAccounts,
      values.bankAccountId,
      values.context,
    ]
  );

  const compatibleContextCategories = useMemo(
    () =>
      getSelectableCategories({
        context: values.context,
        transactionType: 'ALL',
      }),
    [getSelectableCategories, values.context]
  );

  function handleChange<K extends keyof TransactionFormValues>(
    field: K,
    value: TransactionFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (submitError) {
      setSubmitError(null);
    }
  }

  function handleSelectType(nextType: TransactionType) {
    setValues((prev) => ({
      ...prev,
      type: nextType,
      paymentMethod: nextType === 'EXPENSE' ? prev.paymentMethod : '',
    }));
    setErrors((prev) => ({ ...prev, type: undefined, paymentMethod: undefined }));
    if (submitError) {
      setSubmitError(null);
    }
  }

  function handleSelectContext(nextContext: TransactionContext) {
    const nextBankAccountId = resolveDefaultAccountIdForContext(
      effectiveAccounts,
      nextContext,
      null,
      activeCompany?.id ?? null
    );
    const nextContextCategories = getSelectableCategories({
      context: nextContext,
      transactionType: 'ALL',
    });

    setValues((prev) => {
      const normalizedCurrentCategory = prev.category.trim().toLowerCase();
      const matchingInNext = nextContextCategories.find(
        (cat) => cat.name.trim().toLowerCase() === normalizedCurrentCategory
      );

      return {
        ...prev,
        context: nextContext,
        bankAccountId: nextBankAccountId,
        category: matchingInNext ? matchingInNext.name : '',
        categoryType: matchingInNext ? matchingInNext.origin : 'STANDARD',
      };
    });

    setErrors((prev) => ({
      ...prev,
      context: undefined,
      bankAccountId: undefined,
      category: undefined,
    }));
    if (submitError) {
      setSubmitError(null);
    }
  }

  function handleSelectCategory(_categoryId: string, selectedCategory: Category) {
    setValues((prev) => ({
      ...prev,
      category: selectedCategory.name,
      categoryType: selectedCategory.origin,
    }));
    setErrors((prev) => ({ ...prev, category: undefined }));
    if (submitError) {
      setSubmitError(null);
    }
  }

  async function handleCreateInlineCategory(payload: CategoryPayload) {
    const created = await createCategory(payload);
    setValues((prev) => {
      const contextChanged = created.context !== prev.context;
      return {
        ...prev,
        context: created.context,
        type: created.transactionType,
        category: created.name,
        categoryType: created.origin,
        bankAccountId: contextChanged
          ? resolveDefaultAccountIdForContext(
              effectiveAccounts,
              created.context,
              null,
              activeCompany?.id ?? null
            )
          : prev.bankAccountId,
      };
    });
    setErrors((prev) => ({ ...prev, category: undefined }));
  }

  async function handleSave() {
    const normalizedValues: TransactionFormValues = {
      ...values,
      bankAccountId: resolvedBankAccountId,
    };
    const nextErrors = validateTransactionForm(normalizedValues);
    setErrors(nextErrors);

    if (hasTransactionFormErrors(nextErrors)) {
      return;
    }

    const normalizedCategory = values.category.trim().toLowerCase();
    const matchedCategory = compatibleContextCategories.find(
      (cat) => cat.name.trim().toLowerCase() === normalizedCategory
    );

    const payload = toTransactionPayload({
      ...normalizedValues,
      categoryType: matchedCategory?.origin ?? values.categoryType,
    });

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      if (onSubmit) {
        await onSubmit(payload, transaction);
      } else if (transaction) {
        await updateTransaction(transaction, payload);
      } else {
        await createTransaction(payload);
      }
      onClose();
    } catch (error) {
      setSubmitError(getTransactionErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  const trimmedDescriptionLength = values.description.trim().length;

  return (
    <View style={styles.backdrop}>
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityLabel="Fechar modal de lançamento"
        onPress={() => {
          if (!isSubmitting) onClose();
        }}
      />

      <View style={styles.modalCard} accessibilityViewIsModal>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>
              {isEditing ? 'Editar lançamento' : 'Nova movimentação'}
            </Text>
            <Text style={styles.subtitle}>
              {isEditing
                ? 'Atualize os dados da receita ou despesa selecionada.'
                : 'Registre uma receita ou despesa vinculada ao contexto pessoal ou da empresa.'}
            </Text>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.closeButton,
              pressed && styles.closeButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Fechar"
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

          {/* Tipo: Receita ou Despesa */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Tipo do lançamento <Text style={styles.requiredMark}>*</Text>
            </Text>
            <View style={styles.optionsRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.optionCard,
                  values.type === 'INCOME' && styles.optionCardIncomeSelected,
                  pressed && !isSubmitting && styles.optionCardPressed,
                ]}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: values.type === 'INCOME',
                  disabled: isSubmitting,
                }}
                disabled={isSubmitting}
                onPress={() => handleSelectType('INCOME')}
              >
                <View
                  style={[
                    styles.optionIconBadge,
                    values.type === 'INCOME'
                      ? styles.optionIconBadgeIncome
                      : styles.optionIconBadgeNeutral,
                  ]}
                >
                  <ArrowDownIcon
                    size={16}
                    color={
                      values.type === 'INCOME'
                        ? BrandColors.toReceiveText
                        : BrandColors.textSoft
                    }
                  />
                </View>
                <View style={styles.optionTextBlock}>
                  <Text
                    style={[
                      styles.optionTitle,
                      values.type === 'INCOME' && styles.optionTitleIncome,
                    ]}
                  >
                    Receita
                  </Text>
                  <Text style={styles.optionHint}>Entradas e vendas</Text>
                </View>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.optionCard,
                  values.type === 'EXPENSE' && styles.optionCardExpenseSelected,
                  pressed && !isSubmitting && styles.optionCardPressed,
                ]}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: values.type === 'EXPENSE',
                  disabled: isSubmitting,
                }}
                disabled={isSubmitting}
                onPress={() => handleSelectType('EXPENSE')}
              >
                <View
                  style={[
                    styles.optionIconBadge,
                    values.type === 'EXPENSE'
                      ? styles.optionIconBadgeExpense
                      : styles.optionIconBadgeNeutral,
                  ]}
                >
                  <ArrowUpIcon
                    size={16}
                    color={
                      values.type === 'EXPENSE'
                        ? BrandColors.toPayText
                        : BrandColors.textSoft
                    }
                  />
                </View>
                <View style={styles.optionTextBlock}>
                  <Text
                    style={[
                      styles.optionTitle,
                      values.type === 'EXPENSE' && styles.optionTitleExpense,
                    ]}
                  >
                    Despesa
                  </Text>
                  <Text style={styles.optionHint}>Saídas e pagamentos</Text>
                </View>
              </Pressable>
            </View>
            {errors.type && <Text style={styles.fieldError}>{errors.type}</Text>}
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
                onPress={() => handleSelectContext('COMPANY')}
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
                  <Text style={styles.optionHint}>Finanças do negócio</Text>
                </View>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.optionCard,
                  values.context === 'PERSONAL' &&
                    styles.optionCardContextSelected,
                  pressed && !isSubmitting && styles.optionCardPressed,
                ]}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: values.context === 'PERSONAL',
                  disabled: isSubmitting,
                }}
                disabled={isSubmitting}
                onPress={() => handleSelectContext('PERSONAL')}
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
            {errors.context && (
              <Text style={styles.fieldError}>{errors.context}</Text>
            )}
          </View>

          {/* Valor e Data */}
          <View style={styles.twoColumnsRow}>
            <View style={[styles.fieldGroup, styles.columnItem]}>
              <Text style={styles.label}>
                Valor (R$) <Text style={styles.requiredMark}>*</Text>
              </Text>
              <View
                style={[
                  styles.amountInputWrapper,
                  focusedField === 'amount' && styles.inputFocused,
                  Boolean(errors.amount) && styles.inputError,
                ]}
              >
                <Text style={styles.currencyPrefix}>R$</Text>
                <TextInput
                  style={styles.amountInput}
                  placeholder="0,00"
                  placeholderTextColor="rgba(91, 102, 96, 0.72)"
                  keyboardType="decimal-pad"
                  value={values.amount}
                  onChangeText={(text) =>
                    handleChange('amount', sanitizePositiveAmountInput(text))
                  }
                  onFocus={() => setFocusedField('amount')}
                  onBlur={() => setFocusedField(null)}
                  editable={!isSubmitting}
                  accessibilityLabel="Valor do lançamento"
                />
              </View>
              {errors.amount ? (
                <Text style={styles.fieldError}>{errors.amount}</Text>
              ) : (
                <Text style={styles.helperText}>Maior que zero</Text>
              )}
            </View>

            <View style={[styles.fieldGroup, styles.columnItem]}>
              <View style={styles.labelWithShortcut}>
                <Text style={styles.label}>
                  Data <Text style={styles.requiredMark}>*</Text>
                </Text>
                <Pressable
                  style={({ pressed }) => [
                    styles.inlineChip,
                    pressed && styles.inlineChipPressed,
                  ]}
                  accessibilityRole="button"
                  disabled={isSubmitting}
                  onPress={() =>
                    handleChange('date', formatDatePtBr(getTodayIsoDate()))
                  }
                >
                  <Text style={styles.inlineChipText}>Hoje</Text>
                </Pressable>
              </View>
              <TextInput
                style={[
                  styles.input,
                  focusedField === 'date' && styles.inputFocused,
                  Boolean(errors.date) && styles.inputError,
                ]}
                placeholder="DD/MM/AAAA"
                placeholderTextColor="rgba(91, 102, 96, 0.72)"
                keyboardType="numeric"
                maxLength={10}
                value={values.date}
                onChangeText={(text) =>
                  handleChange('date', formatDateInputMask(text))
                }
                onFocus={() => setFocusedField('date')}
                onBlur={() => setFocusedField(null)}
                editable={!isSubmitting}
                accessibilityLabel="Data do lançamento"
              />
              {errors.date ? (
                <Text style={styles.fieldError}>{errors.date}</Text>
              ) : (
                <Text style={styles.helperText}>Formato DD/MM/AAAA</Text>
              )}
            </View>
          </View>

          {/* Categoria */}
          <CategorySelector
            value={values.category || null}
            onChange={handleSelectCategory}
            context={values.context}
            transactionType={values.type}
            fallbackToContextCategories
            error={errors.category}
            disabled={isSubmitting}
            onRequestCreateCategory={() => setCreateCategoryOpen(true)}
          />

          {/* Conta financeira (integração F4.4 + ensureDefaultAccounts) */}
          <AccountSelector
            value={resolvedBankAccountId || null}
            onChange={(accountId) => handleChange('bankAccountId', accountId)}
            accounts={effectiveAccounts}
            context={values.context}
            companyId={values.context === 'COMPANY' ? activeCompany?.id ?? null : null}
            placeholder="Conta padrão do contexto (automática)"
            error={errors.bankAccountId}
            disabled={isSubmitting}
          />

          {/* Descrição */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelWithShortcut}>
              <Text style={styles.label}>
                Descrição <Text style={styles.requiredMark}>*</Text>
              </Text>
              <Text style={styles.counterText}>
                {trimmedDescriptionLength}/{TRANSACTION_DESCRIPTION_MAX_LENGTH}
              </Text>
            </View>
            <TextInput
              style={[
                styles.input,
                focusedField === 'description' && styles.inputFocused,
                Boolean(errors.description) && styles.inputError,
              ]}
              placeholder={
                values.type === 'INCOME'
                  ? 'Ex.: Serviço prestado para cliente Silva'
                  : 'Ex.: Pagamento de fornecedor ou compra de material'
              }
              placeholderTextColor="rgba(91, 102, 96, 0.72)"
              maxLength={TRANSACTION_DESCRIPTION_MAX_LENGTH}
              value={values.description}
              onChangeText={(text) => handleChange('description', text)}
              onFocus={() => setFocusedField('description')}
              onBlur={() => setFocusedField(null)}
              editable={!isSubmitting}
              accessibilityLabel="Descrição do lançamento"
            />
            {errors.description && (
              <Text style={styles.fieldError}>{errors.description}</Text>
            )}
          </View>

          {/* Forma de pagamento (apenas para Despesa) */}
          {values.type === 'EXPENSE' && (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Forma de pagamento (opcional)</Text>
              <View style={styles.chipsRow}>
                {PAYMENT_METHOD_OPTIONS.map((option) => {
                  const selected =
                    values.paymentMethod.trim().toLowerCase() ===
                    option.toLowerCase();
                  return (
                    <Pressable
                      key={option}
                      style={({ pressed }) => [
                        styles.methodChip,
                        selected && styles.methodChipSelected,
                        pressed && !isSubmitting && styles.methodChipPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      disabled={isSubmitting}
                      onPress={() =>
                        handleChange('paymentMethod', selected ? '' : option)
                      }
                    >
                      <Text
                        style={[
                          styles.methodChipText,
                          selected && styles.methodChipTextSelected,
                        ]}
                      >
                        {option}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                style={[
                  styles.input,
                  focusedField === 'paymentMethod' && styles.inputFocused,
                  Boolean(errors.paymentMethod) && styles.inputError,
                ]}
                placeholder="Ou digite outra forma de pagamento"
                placeholderTextColor="rgba(91, 102, 96, 0.72)"
                maxLength={TRANSACTION_PAYMENT_METHOD_MAX_LENGTH}
                value={values.paymentMethod}
                onChangeText={(text) => handleChange('paymentMethod', text)}
                onFocus={() => setFocusedField('paymentMethod')}
                onBlur={() => setFocusedField(null)}
                editable={!isSubmitting}
                accessibilityLabel="Forma de pagamento"
              />
              {errors.paymentMethod && (
                <Text style={styles.fieldError}>{errors.paymentMethod}</Text>
              )}
            </View>
          )}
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
                  : 'Registrar lançamento'}
            </Text>
          </Pressable>
        </View>
      </View>

      <CategoryFormModal
        visible={createCategoryOpen}
        category={null}
        defaultContext={values.context}
        defaultTransactionType={values.type}
        existingCategories={categories}
        onClose={() => setCreateCategoryOpen(false)}
        onSubmit={handleCreateInlineCategory}
      />
    </View>
  );
}

/**
 * Modal Web de criação e edição de receitas e despesas (`F5.1` / `#50`).
 */
export function TransactionFormModal({
  visible,
  transaction = null,
  defaultType = 'EXPENSE',
  defaultContext = 'COMPANY',
  defaultBankAccountId = null,
  accounts,
  onClose,
  onSubmit,
}: TransactionFormModalProps) {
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
        <TransactionFormContent
          key={
            transaction?.id ??
            `new-tx-${defaultType}-${defaultContext}-${defaultBankAccountId ?? 'auto'}`
          }
          transaction={transaction}
          defaultType={defaultType}
          defaultContext={defaultContext}
          defaultBankAccountId={defaultBankAccountId}
          accountsProp={accounts}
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
    maxWidth: 620,
    maxHeight: '92%',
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
    gap: 16,
    paddingBottom: 6,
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

  twoColumnsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  columnItem: {
    flexGrow: 1,
    flexBasis: 200,
    minWidth: 0,
  },

  fieldGroup: {
    gap: 7,
  },
  labelWithShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  counterText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  inlineChip: {
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: '#EEF6EB',
  },
  inlineChipPressed: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  inlineChipText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: BrandColors.darkGreen,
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
  amountInputWrapper: {
    height: 46,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    borderRadius: 12,
    backgroundColor: BrandColors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  currencyPrefix: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 15,
    color: BrandColors.textSoft,
  },
  amountInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: FontFamily.bodyBold,
    fontSize: 16,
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
    padding: 13,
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

  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  methodChip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
  },
  methodChipSelected: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: '#EEF6EB',
  },
  methodChipPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  methodChipText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  methodChipTextSelected: {
    fontFamily: FontFamily.bodyBold,
    color: BrandColors.darkGreen,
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
