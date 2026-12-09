import React, { useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type TextInput,
} from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import {
  BottomSheetModal,
  FeedbackBanner,
  PickerSheet,
  PickerTrigger,
  PrimaryButton,
  TextField,
  type PickerOption,
} from '@shared/components';
import { colors, FontFamily, radius } from '@shared/constants';
import { formatCnpj } from '@shared/utils';
import type { Company } from '@features/companies/types';
import { getAccountErrorMessage } from '../../service';
import type {
  AccountContext,
  BankAccount,
  BankAccountFormErrors,
  BankAccountFormValues,
  BankAccountPayload,
} from '../../types';
import {
  hasAccountFormErrors,
  sanitizeBalanceInput,
  toAccountFormValues,
  toAccountPayload,
  validateAccountForm,
} from '../../validation';

export interface AccountFormSheetMobileProps {
  visible: boolean;
  account?: BankAccount | null;
  companies: Company[];
  defaultCompanyId?: string | null;
  defaultContext?: AccountContext;
  onClose: () => void;
  onSubmit: (payload: BankAccountPayload) => Promise<void>;
}

export function AccountFormSheetMobile({
  visible,
  account,
  companies,
  defaultCompanyId,
  defaultContext = 'COMPANY',
  onClose,
  onSubmit,
}: AccountFormSheetMobileProps) {
  if (!visible) return null;

  return (
    <AccountFormSheetContent
      key={`${account?.id ?? 'new'}-${defaultContext}-${defaultCompanyId ?? 'none'}`}
      account={account}
      companies={companies}
      defaultCompanyId={defaultCompanyId}
      defaultContext={defaultContext}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

type AccountFormSheetContentProps = Omit<AccountFormSheetMobileProps, 'visible'>;

function AccountFormSheetContent({
  account,
  companies,
  defaultCompanyId,
  defaultContext = 'COMPANY',
  onClose,
  onSubmit,
}: AccountFormSheetContentProps) {
  const isEditing = Boolean(account);

  const nameRef = useRef<TextInput>(null);
  const balanceRef = useRef<TextInput>(null);
  const institutionRef = useRef<TextInput>(null);
  const agencyRef = useRef<TextInput>(null);
  const accountNumberRef = useRef<TextInput>(null);

  const [values, setValues] = useState<BankAccountFormValues>(() =>
    toAccountFormValues(account, defaultCompanyId, defaultContext)
  );
  const [errors, setErrors] = useState<BankAccountFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [companyPickerOpen, setCompanyPickerOpen] = useState(false);

  const availableCompanyIds = useMemo(
    () => companies.map((company) => company.id),
    [companies]
  );

  const companyOptions = useMemo<PickerOption<string>[]>(
    () =>
      companies.map((company) => ({
        value: company.id,
        label: company.name,
        subtitle: [
          company.tradeName,
          company.cnpj ? formatCnpj(company.cnpj) : null,
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
        badge: company.isPrimary ? 'Principal' : undefined,
        icon: 'briefcase',
      })),
    [companies]
  );

  const selectedCompany = useMemo(
    () => companies.find((company) => company.id === values.companyId) ?? null,
    [companies, values.companyId]
  );

  function updateField<K extends keyof BankAccountFormValues>(
    field: K,
    value: BankAccountFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (field in errors) {
      setErrors((prev) => ({
        ...prev,
        [field as keyof BankAccountFormErrors]: undefined,
      }));
    }
    if (submitError) setSubmitError(null);
  }

  function handleSelectContext(nextContext: AccountContext) {
    setValues((prev) => ({
      ...prev,
      context: nextContext,
      companyId:
        nextContext === 'COMPANY'
          ? prev.companyId || defaultCompanyId || companies[0]?.id || ''
          : prev.companyId,
    }));
    setErrors((prev) => ({
      ...prev,
      context: undefined,
      companyId: undefined,
    }));
    if (submitError) setSubmitError(null);
  }

  async function handleSubmit() {
    if (isSubmitting) return;

    const validationErrors = validateAccountForm(values, availableCompanyIds);
    setErrors(validationErrors);
    setSubmitError(null);

    if (hasAccountFormErrors(validationErrors)) {
      if (validationErrors.name) {
        nameRef.current?.focus();
      } else if (validationErrors.initialBalance) {
        balanceRef.current?.focus();
      } else if (validationErrors.financialInstitution) {
        institutionRef.current?.focus();
      } else if (validationErrors.agency) {
        agencyRef.current?.focus();
      } else if (validationErrors.accountNumber) {
        accountNumberRef.current?.focus();
      }
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(toAccountPayload(values));
      onClose();
    } catch (error) {
      setSubmitError(getAccountErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  const companyContextBlocked =
    values.context === 'COMPANY' && companies.length === 0;

  return (
    <>
      <BottomSheetModal
        visible
        onClose={onClose}
        title={isEditing ? 'Editar conta' : 'Nova conta financeira'}
        subtitle={
          isEditing
            ? 'Atualize os dados da conta selecionada.'
            : 'Cadastre uma conta pessoal ou empresarial para acompanhar seus saldos.'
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
              title={isEditing ? 'Salvar alterações' : 'Cadastrar conta'}
              onPress={() => {
                void handleSubmit();
              }}
              loading={isSubmitting}
              disabled={companyContextBlocked}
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
          label="Nome da conta *"
          placeholder="Ex.: Conta corrente PJ, Carteira pessoal"
          value={values.name}
          onChangeText={(text) => updateField('name', text)}
          maxLength={120}
          returnKeyType="next"
          editable={!isSubmitting}
          error={errors.name}
          onSubmitEditing={() => balanceRef.current?.focus()}
        />

        <TextField
          ref={balanceRef}
          label="Saldo inicial *"
          prefix="R$"
          placeholder="0,00"
          value={values.initialBalance}
          onChangeText={(text) =>
            updateField('initialBalance', sanitizeBalanceInput(text))
          }
          keyboardType="numbers-and-punctuation"
          returnKeyType="next"
          editable={!isSubmitting}
          error={errors.initialBalance}
          helperText={
            isEditing
              ? 'Alterações no saldo inicial refletem automaticamente no saldo atual.'
              : 'Aceita valores positivos, 0,00 ou negativos.'
          }
          onSubmitEditing={() => institutionRef.current?.focus()}
        />

        <View style={styles.sectionBlock}>
          <Text style={styles.fieldLabel}>Contexto da conta *</Text>
          <View style={styles.contextRow}>
            <TouchableOpacity
              style={[
                styles.contextCard,
                values.context === 'COMPANY' && styles.contextCardActive,
              ]}
              disabled={isSubmitting}
              onPress={() => handleSelectContext('COMPANY')}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected: values.context === 'COMPANY' }}
            >
              <Feather
                name="briefcase"
                size={18}
                color={
                  values.context === 'COMPANY'
                    ? colors.surface
                    : colors.primary
                }
              />
              <Text
                style={[
                  styles.contextTitle,
                  values.context === 'COMPANY' && styles.contextTitleActive,
                ]}
              >
                Empresa
              </Text>
              <Text
                style={[
                  styles.contextHint,
                  values.context === 'COMPANY' && styles.contextHintActive,
                ]}
              >
                Finanças do MEI
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.contextCard,
                values.context === 'PERSONAL' && styles.contextCardActive,
              ]}
              disabled={isSubmitting}
              onPress={() => handleSelectContext('PERSONAL')}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected: values.context === 'PERSONAL' }}
            >
              <Feather
                name="user"
                size={18}
                color={
                  values.context === 'PERSONAL'
                    ? colors.surface
                    : colors.primary
                }
              />
              <Text
                style={[
                  styles.contextTitle,
                  values.context === 'PERSONAL' && styles.contextTitleActive,
                ]}
              >
                Pessoal
              </Text>
              <Text
                style={[
                  styles.contextHint,
                  values.context === 'PERSONAL' && styles.contextHintActive,
                ]}
              >
                Finanças PF
              </Text>
            </TouchableOpacity>
          </View>
          {errors.context ? (
            <Text style={styles.errorText}>{errors.context}</Text>
          ) : null}
        </View>

        {values.context === 'COMPANY' ? (
          companies.length === 0 ? (
            <FeedbackBanner
              variant="warning"
              title="Nenhuma empresa cadastrada"
              message="Cadastre uma empresa antes de criar uma conta empresarial, ou selecione o contexto Pessoal."
              actionLabel="Cadastrar empresa"
              onAction={() => {
                onClose();
                router.push('/empresas');
              }}
              style={styles.banner}
            />
          ) : (
            <PickerTrigger
              label="Empresa vinculada *"
              valueText={selectedCompany?.name ?? null}
              placeholder="Selecione uma empresa"
              icon="briefcase"
              disabled={isSubmitting}
              error={errors.companyId}
              onPress={() => setCompanyPickerOpen(true)}
            />
          )
        ) : null}

        <View style={styles.optionalHeader}>
          <Text style={styles.optionalTitle}>Dados bancários (opcional)</Text>
        </View>

        <TextField
          ref={institutionRef}
          label="Instituição financeira"
          placeholder="Ex.: Banco do Brasil, Nubank, Caixa"
          value={values.financialInstitution}
          onChangeText={(text) => updateField('financialInstitution', text)}
          maxLength={120}
          returnKeyType="next"
          editable={!isSubmitting}
          error={errors.financialInstitution}
          onSubmitEditing={() => agencyRef.current?.focus()}
        />

        <View style={styles.twoColRow}>
          <TextField
            ref={agencyRef}
            label="Agência"
            placeholder="0001"
            value={values.agency}
            onChangeText={(text) => updateField('agency', text)}
            maxLength={20}
            returnKeyType="next"
            editable={!isSubmitting}
            error={errors.agency}
            onSubmitEditing={() => accountNumberRef.current?.focus()}
            containerStyle={styles.halfField}
          />
          <TextField
            ref={accountNumberRef}
            label="Número da conta"
            placeholder="12345-6"
            value={values.accountNumber}
            onChangeText={(text) => updateField('accountNumber', text)}
            maxLength={30}
            returnKeyType="done"
            editable={!isSubmitting}
            error={errors.accountNumber}
            onSubmitEditing={() => {
              void handleSubmit();
            }}
            containerStyle={styles.halfField}
          />
        </View>
      </BottomSheetModal>

      <PickerSheet
        visible={companyPickerOpen}
        onClose={() => setCompanyPickerOpen(false)}
        title="Empresa vinculada"
        subtitle="Selecione a empresa dona desta conta financeira."
        options={companyOptions}
        selectedValue={values.companyId || null}
        onSelect={(companyId) => updateField('companyId', companyId)}
        searchable={companies.length > 4}
        searchPlaceholder="Buscar empresa..."
        footerAction={{
          label: 'Gerenciar empresas',
          icon: 'briefcase',
          onPress: () => {
            onClose();
            router.push('/empresas');
          },
        }}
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
  contextRow: {
    flexDirection: 'row',
    gap: 10,
  },
  contextCard: {
    flex: 1,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 4,
  },
  contextCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  contextTitle: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: colors.primary,
    marginTop: 4,
  },
  contextTitleActive: {
    color: colors.surface,
  },
  contextHint: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    color: colors.textMuted,
  },
  contextHintActive: {
    color: 'rgba(255, 255, 255, 0.85)',
  },
  errorText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.danger,
    marginTop: 6,
  },
  optionalHeader: {
    paddingTop: 12,
    marginBottom: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  optionalTitle: {
    fontFamily: FontFamily.title,
    fontSize: 15,
    color: colors.primary,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  halfField: {
    flex: 1,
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
