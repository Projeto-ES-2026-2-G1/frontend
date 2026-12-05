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
import { router } from 'expo-router';
import { BrandColors, FontFamily, formatCnpj } from '@shared';
import type { Company } from '@features/companies/types';
import type {
  AccountContext,
  BankAccount,
  BankAccountFormErrors,
  BankAccountFormValues,
  BankAccountPayload,
} from '../../types';
import { getAccountErrorMessage } from '../../service';
import {
  hasAccountFormErrors,
  sanitizeBalanceInput,
  toAccountFormValues,
  toAccountPayload,
  validateAccountForm,
} from '../../validation';
import { BuildingIcon, CheckIcon, CloseIcon, UserIcon } from './icons';

export interface AccountFormModalProps {
  visible: boolean;
  /** Conta em edição, ou `null` para criação. */
  account: BankAccount | null;
  companies: Company[];
  defaultCompanyId: string | null;
  onClose: () => void;
  onSubmit: (payload: BankAccountPayload) => Promise<void>;
}

interface AccountFormContentProps {
  account: BankAccount | null;
  companies: Company[];
  defaultCompanyId: string | null;
  onClose: () => void;
  onSubmit: (payload: BankAccountPayload) => Promise<void>;
  onBusyChange: (busy: boolean) => void;
}

function AccountFormContent({
  account,
  companies,
  defaultCompanyId,
  onClose,
  onSubmit,
  onBusyChange,
}: AccountFormContentProps) {
  const isEditing = account !== null;
  const fallbackCompanyId = defaultCompanyId ?? companies[0]?.id ?? null;

  const [values, setValues] = useState<BankAccountFormValues>(() =>
    toAccountFormValues(account, fallbackCompanyId)
  );
  const [errors, setErrors] = useState<BankAccountFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [focusedField, setFocusedField] = useState<keyof BankAccountFormValues | null>(null);

  useEffect(() => {
    onBusyChange(isSubmitting);
    return () => onBusyChange(false);
  }, [isSubmitting, onBusyChange]);

  function handleChange<K extends keyof BankAccountFormValues>(
    field: K,
    value: BankAccountFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (submitError) {
      setSubmitError(null);
    }
  }

  function handleSelectContext(nextContext: AccountContext) {
    setValues((prev) => ({
      ...prev,
      context: nextContext,
      companyId:
        nextContext === 'COMPANY'
          ? prev.companyId || fallbackCompanyId || ''
          : prev.companyId,
    }));
    setErrors((prev) => ({ ...prev, context: undefined, companyId: undefined }));
    if (submitError) {
      setSubmitError(null);
    }
  }

  async function handleSave() {
    const companyIds = companies.map((company) => company.id);
    const nextErrors = validateAccountForm(values, companyIds);
    setErrors(nextErrors);

    if (hasAccountFormErrors(nextErrors)) {
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await onSubmit(toAccountPayload(values));
      onClose();
    } catch (error) {
      setSubmitError(getAccountErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleGoToCompanies() {
    onClose();
    router.push('/empresas');
  }

  return (
    <View style={styles.backdrop}>
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityLabel="Fechar formulário de conta financeira"
        onPress={() => {
          if (!isSubmitting) onClose();
        }}
      />

      <View style={styles.modalCard} accessibilityViewIsModal>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>
              {isEditing ? 'Editar conta financeira' : 'Nova conta financeira'}
            </Text>
            <Text style={styles.subtitle}>
              {isEditing
                ? 'Atualize os dados da conta, contexto e informações bancárias.'
                : 'Cadastre uma conta pessoal ou empresarial para acompanhar seu saldo.'}
            </Text>
          </View>

          <Pressable
            style={({ pressed }) => [styles.closeButton, pressed && styles.closeButtonPressed]}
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

          {/* Nome da conta + Saldo inicial */}
          <View style={styles.rowFields}>
            <View style={[styles.fieldGroup, styles.nameField]}>
              <Text style={styles.label}>
                Nome da conta <Text style={styles.requiredMark}>*</Text>
              </Text>
              <TextInput
                style={[
                  styles.input,
                  focusedField === 'name' && styles.inputFocused,
                  Boolean(errors.name) && styles.inputError,
                ]}
                placeholder="Ex.: Conta Corrente Inter, Carteira"
                placeholderTextColor="rgba(91, 102, 96, 0.72)"
                maxLength={120}
                value={values.name}
                onChangeText={(text) => handleChange('name', text)}
                onFocus={() => setFocusedField('name')}
                onBlur={() => setFocusedField(null)}
                editable={!isSubmitting}
                accessibilityLabel="Nome da conta"
              />
              {errors.name && <Text style={styles.fieldError}>{errors.name}</Text>}
            </View>

            <View style={[styles.fieldGroup, styles.balanceField]}>
              <Text style={styles.label}>
                Saldo inicial <Text style={styles.requiredMark}>*</Text>
              </Text>
              <View
                style={[
                  styles.currencyInputWrapper,
                  focusedField === 'initialBalance' && styles.inputFocused,
                  Boolean(errors.initialBalance) && styles.inputError,
                ]}
              >
                <Text style={styles.currencyPrefix}>R$</Text>
                <TextInput
                  style={styles.currencyInput}
                  placeholder="0,00"
                  placeholderTextColor="rgba(91, 102, 96, 0.72)"
                  keyboardType="decimal-pad"
                  value={values.initialBalance}
                  onChangeText={(text) =>
                    handleChange('initialBalance', sanitizeBalanceInput(text))
                  }
                  onFocus={() => setFocusedField('initialBalance')}
                  onBlur={() => setFocusedField(null)}
                  editable={!isSubmitting}
                  accessibilityLabel="Saldo inicial da conta"
                />
              </View>
              {errors.initialBalance ? (
                <Text style={styles.fieldError}>{errors.initialBalance}</Text>
              ) : (
                <Text style={styles.helperText}>
                  {isEditing
                    ? 'Ajustes refletem automaticamente no saldo atual.'
                    : 'Use vírgula ou ponto para centavos (ex.: 1.500,00).'}
                </Text>
              )}
            </View>
          </View>

          {/* Contexto: Pessoal ou Empresa */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Contexto <Text style={styles.requiredMark}>*</Text>
            </Text>

            <View
              style={styles.contextOptionsRow}
              accessibilityRole="radiogroup"
              accessibilityLabel="Contexto da conta"
            >
              <Pressable
                style={({ pressed }) => [
                  styles.contextOption,
                  values.context === 'COMPANY' && styles.contextOptionSelected,
                  pressed && values.context !== 'COMPANY' && styles.contextOptionPressed,
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected: values.context === 'COMPANY' }}
                disabled={isSubmitting}
                onPress={() => handleSelectContext('COMPANY')}
              >
                <View
                  style={[
                    styles.contextIconCircle,
                    values.context === 'COMPANY' && styles.contextIconCircleSelected,
                  ]}
                >
                  <BuildingIcon
                    size={17}
                    color={
                      values.context === 'COMPANY' ? BrandColors.white : BrandColors.darkGreen
                    }
                  />
                </View>
                <View style={styles.contextOptionTextGroup}>
                  <Text style={styles.contextOptionTitle}>Empresa</Text>
                  <Text style={styles.contextOptionSubtitle}>
                    Movimentações vinculadas ao seu CNPJ/negócio
                  </Text>
                </View>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.contextOption,
                  values.context === 'PERSONAL' && styles.contextOptionSelected,
                  pressed && values.context !== 'PERSONAL' && styles.contextOptionPressed,
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected: values.context === 'PERSONAL' }}
                disabled={isSubmitting}
                onPress={() => handleSelectContext('PERSONAL')}
              >
                <View
                  style={[
                    styles.contextIconCircle,
                    values.context === 'PERSONAL' && styles.contextIconCircleSelected,
                  ]}
                >
                  <UserIcon
                    size={17}
                    color={
                      values.context === 'PERSONAL' ? BrandColors.white : BrandColors.darkGreen
                    }
                  />
                </View>
                <View style={styles.contextOptionTextGroup}>
                  <Text style={styles.contextOptionTitle}>Pessoal</Text>
                  <Text style={styles.contextOptionSubtitle}>
                    Finanças pessoais separadas da empresa
                  </Text>
                </View>
              </Pressable>
            </View>
            {errors.context && <Text style={styles.fieldError}>{errors.context}</Text>}
          </View>

          {/* Seleção da empresa quando empresarial */}
          {values.context === 'COMPANY' && (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                Empresa vinculada <Text style={styles.requiredMark}>*</Text>
              </Text>

              {companies.length === 0 ? (
                <View style={styles.noCompanyCard}>
                  <Text style={styles.noCompanyText}>
                    Você ainda não possui empresas cadastradas. Cadastre uma empresa para vincular
                    contas empresariais.
                  </Text>
                  <Pressable
                    style={({ pressed }) => [
                      styles.goToCompaniesButton,
                      pressed && styles.goToCompaniesButtonPressed,
                    ]}
                    accessibilityRole="button"
                    onPress={handleGoToCompanies}
                  >
                    <BuildingIcon size={15} color={BrandColors.darkGreen} />
                    <Text style={styles.goToCompaniesButtonText}>Cadastrar empresa</Text>
                  </Pressable>
                </View>
              ) : (
                <View
                  style={[
                    styles.companyList,
                    Boolean(errors.companyId) && styles.companyListError,
                  ]}
                  accessibilityRole="radiogroup"
                  accessibilityLabel="Selecionar empresa vinculada"
                >
                  {companies.map((company) => {
                    const isSelected = values.companyId === company.id;
                    const meta = [
                      company.tradeName,
                      company.cnpj ? formatCnpj(company.cnpj) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <Pressable
                        key={company.id}
                        style={({ pressed }) => [
                          styles.companyOption,
                          isSelected && styles.companyOptionSelected,
                          pressed && !isSelected && styles.companyOptionPressed,
                        ]}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: isSelected }}
                        disabled={isSubmitting}
                        onPress={() => handleChange('companyId', company.id)}
                      >
                        <View style={styles.companyOptionText}>
                          <Text numberOfLines={1} style={styles.companyOptionName}>
                            {company.name}
                          </Text>
                          {meta.length > 0 && (
                            <Text numberOfLines={1} style={styles.companyOptionMeta}>
                              {meta}
                            </Text>
                          )}
                        </View>
                        <View style={styles.companyCheckSlot}>
                          {isSelected && <CheckIcon size={16} color={BrandColors.darkGreen} />}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
              {errors.companyId && <Text style={styles.fieldError}>{errors.companyId}</Text>}
            </View>
          )}

          {/* Campos opcionais de banco */}
          <View style={styles.optionalSection}>
            <View style={styles.optionalHeader}>
              <Text style={styles.optionalTitle}>Dados bancários</Text>
              <Text style={styles.optionalBadge}>Opcional</Text>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Instituição / Banco</Text>
              <TextInput
                style={[
                  styles.input,
                  focusedField === 'financialInstitution' && styles.inputFocused,
                  Boolean(errors.financialInstitution) && styles.inputError,
                ]}
                placeholder="Ex.: Nubank, Banco Inter, Itaú, Caixa"
                placeholderTextColor="rgba(91, 102, 96, 0.72)"
                maxLength={120}
                value={values.financialInstitution}
                onChangeText={(text) => handleChange('financialInstitution', text)}
                onFocus={() => setFocusedField('financialInstitution')}
                onBlur={() => setFocusedField(null)}
                editable={!isSubmitting}
                accessibilityLabel="Instituição financeira ou banco"
              />
              {errors.financialInstitution && (
                <Text style={styles.fieldError}>{errors.financialInstitution}</Text>
              )}
            </View>

            <View style={styles.rowFields}>
              <View style={[styles.fieldGroup, styles.halfField]}>
                <Text style={styles.label}>Agência</Text>
                <TextInput
                  style={[
                    styles.input,
                    focusedField === 'agency' && styles.inputFocused,
                    Boolean(errors.agency) && styles.inputError,
                  ]}
                  placeholder="Ex.: 0001"
                  placeholderTextColor="rgba(91, 102, 96, 0.72)"
                  maxLength={20}
                  value={values.agency}
                  onChangeText={(text) => handleChange('agency', text)}
                  onFocus={() => setFocusedField('agency')}
                  onBlur={() => setFocusedField(null)}
                  editable={!isSubmitting}
                  accessibilityLabel="Agência bancária"
                />
                {errors.agency && <Text style={styles.fieldError}>{errors.agency}</Text>}
              </View>

              <View style={[styles.fieldGroup, styles.halfField]}>
                <Text style={styles.label}>Número da conta</Text>
                <TextInput
                  style={[
                    styles.input,
                    focusedField === 'accountNumber' && styles.inputFocused,
                    Boolean(errors.accountNumber) && styles.inputError,
                  ]}
                  placeholder="Ex.: 123456-7"
                  placeholderTextColor="rgba(91, 102, 96, 0.72)"
                  maxLength={30}
                  value={values.accountNumber}
                  onChangeText={(text) => handleChange('accountNumber', text)}
                  onFocus={() => setFocusedField('accountNumber')}
                  onBlur={() => setFocusedField(null)}
                  editable={!isSubmitting}
                  accessibilityLabel="Número da conta"
                />
                {errors.accountNumber && (
                  <Text style={styles.fieldError}>{errors.accountNumber}</Text>
                )}
              </View>
            </View>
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
            onPress={() => {
              void handleSave();
            }}
          >
            {isSubmitting && <ActivityIndicator size="small" color={BrandColors.white} />}
            <Text style={styles.primaryButtonText}>
              {isSubmitting
                ? 'Salvando...'
                : isEditing
                  ? 'Salvar alterações'
                  : 'Cadastrar conta'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/**
 * Modal de criação e edição de conta financeira (Página 6, F4.4).
 */
export function AccountFormModal({
  visible,
  account,
  companies,
  defaultCompanyId,
  onClose,
  onSubmit,
}: AccountFormModalProps) {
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
        <AccountFormContent
          key={account?.id ?? 'new-account'}
          account={account}
          companies={companies}
          defaultCompanyId={defaultCompanyId}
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
    maxWidth: 640,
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

  rowFields: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  nameField: {
    flexGrow: 2,
    flexBasis: 260,
    minWidth: 0,
  },
  balanceField: {
    flexGrow: 1,
    flexBasis: 190,
    minWidth: 0,
  },
  halfField: {
    flexGrow: 1,
    flexBasis: 210,
    minWidth: 0,
  },
  fieldGroup: {
    gap: 6,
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
  currencyInputWrapper: {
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
  currencyInput: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontFamily: FontFamily.bodyBold,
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

  contextOptionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  contextOption: {
    flexGrow: 1,
    flexBasis: 230,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: BrandColors.lightGray,
    backgroundColor: '#F8FAF7',
  },
  contextOptionSelected: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: '#F1F7EE',
  },
  contextOptionPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  contextIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: BrandColors.toReceiveBg,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  contextIconCircleSelected: {
    backgroundColor: BrandColors.darkGreen,
  },
  contextOptionTextGroup: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  contextOptionTitle: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  contextOptionSubtitle: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    lineHeight: 16,
    color: BrandColors.textSoft,
  },

  companyList: {
    gap: 8,
    padding: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: BrandColors.lightGray,
    backgroundColor: '#FAFBFA',
  },
  companyListError: {
    borderColor: BrandColors.toPayText,
  },
  companyOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: BrandColors.white,
  },
  companyOptionSelected: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: '#F1F7EE',
  },
  companyOptionPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  companyOptionText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  companyOptionName: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  companyOptionMeta: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  companyCheckSlot: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noCompanyCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    backgroundColor: '#F8FAF7',
    gap: 10,
    alignItems: 'flex-start',
  },
  noCompanyText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 18,
    color: BrandColors.textSoft,
  },
  goToCompaniesButton: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: BrandColors.darkGreen,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: BrandColors.white,
  },
  goToCompaniesButtonPressed: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  goToCompaniesButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.darkGreen,
  },

  optionalSection: {
    marginTop: 4,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BrandColors.lightGray,
    backgroundColor: '#FAFBFA',
    gap: 14,
  },
  optionalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  optionalTitle: {
    fontFamily: FontFamily.title,
    fontSize: 16,
    color: BrandColors.darkGreen,
  },
  optionalBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: BrandColors.lightGray,
    fontFamily: FontFamily.bodyMedium,
    fontSize: 11,
    color: BrandColors.textSoft,
    overflow: 'hidden',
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
