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
import { getCompanyErrorMessage } from '../../service';
import type {
  Company,
  CompanyFormErrors,
  CompanyFormValues,
  CompanyPayload,
} from '../../types';
import {
  hasCompanyFormErrors,
  maskCnpjInput,
  toCompanyFormValues,
  toCompanyPayload,
  validateCompanyForm,
} from '../../validation';

export interface CompanyFormSheetMobileProps {
  visible: boolean;
  company?: Company | null;
  isFirstCompany?: boolean;
  onClose: () => void;
  onSubmit: (payload: CompanyPayload) => Promise<void>;
}

export function CompanyFormSheetMobile({
  visible,
  company,
  isFirstCompany = false,
  onClose,
  onSubmit,
}: CompanyFormSheetMobileProps) {
  if (!visible) return null;

  return (
    <CompanyFormSheetContent
      key={`${company?.id ?? 'new'}-${isFirstCompany ? 'first' : 'regular'}`}
      company={company}
      isFirstCompany={isFirstCompany}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

type CompanyFormSheetContentProps = Omit<CompanyFormSheetMobileProps, 'visible'>;

function CompanyFormSheetContent({
  company,
  isFirstCompany = false,
  onClose,
  onSubmit,
}: CompanyFormSheetContentProps) {
  const isEditing = Boolean(company);
  const isPrimaryLocked = isFirstCompany || Boolean(company?.isPrimary);

  const nameRef = useRef<TextInput>(null);
  const tradeNameRef = useRef<TextInput>(null);
  const businessTypeRef = useRef<TextInput>(null);
  const cnpjRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);

  const [values, setValues] = useState<CompanyFormValues>(() =>
    toCompanyFormValues(company, isFirstCompany)
  );
  const [errors, setErrors] = useState<CompanyFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateField<K extends keyof CompanyFormValues>(
    field: K,
    value: CompanyFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (field in errors) {
      setErrors((prev) => ({
        ...prev,
        [field as keyof CompanyFormErrors]: undefined,
      }));
    }
    if (submitError) setSubmitError(null);
  }

  async function handleSubmit() {
    if (isSubmitting) return;

    const nextValues: CompanyFormValues = {
      ...values,
      isPrimary: isPrimaryLocked ? true : values.isPrimary,
    };

    const validationErrors = validateCompanyForm(nextValues);
    setErrors(validationErrors);
    setSubmitError(null);

    if (hasCompanyFormErrors(validationErrors)) {
      if (validationErrors.name) {
        nameRef.current?.focus();
      } else if (validationErrors.cnpj) {
        cnpjRef.current?.focus();
      } else if (validationErrors.email) {
        emailRef.current?.focus();
      }
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(toCompanyPayload(nextValues));
      onClose();
    } catch (error) {
      setSubmitError(getCompanyErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  const primaryDescription = isFirstCompany
    ? 'A primeira empresa cadastrada é definida automaticamente como principal.'
    : company?.isPrimary
      ? 'Esta já é sua empresa principal. Para trocar, defina outra empresa como principal na listagem.'
      : 'Ao marcar esta opção, a empresa principal anterior será substituída.';

  return (
    <BottomSheetModal
      visible
      onClose={onClose}
      title={isEditing ? 'Editar empresa' : 'Nova empresa'}
      subtitle={
        isEditing
          ? 'Atualize os dados da empresa selecionada.'
          : 'Cadastre um novo negócio para organizar suas finanças.'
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
            title={isEditing ? 'Salvar alterações' : 'Cadastrar empresa'}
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
        label="Nome da empresa *"
        placeholder="Razão social ou nome do negócio"
        value={values.name}
        onChangeText={(text) => updateField('name', text)}
        autoCapitalize="words"
        returnKeyType="next"
        editable={!isSubmitting}
        error={errors.name}
        onSubmitEditing={() => tradeNameRef.current?.focus()}
      />

      <TextField
        ref={tradeNameRef}
        label="Nome fantasia (opcional)"
        placeholder="Como sua empresa é conhecida"
        value={values.tradeName}
        onChangeText={(text) => updateField('tradeName', text)}
        autoCapitalize="words"
        returnKeyType="next"
        editable={!isSubmitting}
        onSubmitEditing={() => businessTypeRef.current?.focus()}
      />

      <TextField
        ref={businessTypeRef}
        label="Tipo de negócio (opcional)"
        placeholder="Ex.: Serviços, Comércio"
        value={values.businessType}
        onChangeText={(text) => updateField('businessType', text)}
        autoCapitalize="words"
        returnKeyType="next"
        editable={!isSubmitting}
        onSubmitEditing={() => cnpjRef.current?.focus()}
      />

      <TextField
        ref={cnpjRef}
        label="CNPJ (opcional)"
        placeholder="00.000.000/0000-00"
        value={values.cnpj}
        onChangeText={(text) => updateField('cnpj', maskCnpjInput(text))}
        keyboardType="number-pad"
        maxLength={18}
        returnKeyType="next"
        editable={!isSubmitting}
        error={errors.cnpj}
        onSubmitEditing={() => emailRef.current?.focus()}
      />

      <TextField
        ref={emailRef}
        label="E-mail da empresa (opcional)"
        placeholder="contato@empresa.com.br"
        value={values.email}
        onChangeText={(text) => updateField('email', text)}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
        editable={!isSubmitting}
        error={errors.email}
        onSubmitEditing={() => {
          void handleSubmit();
        }}
      />

      <TouchableOpacity
        style={[
          styles.primaryToggle,
          values.isPrimary && styles.primaryToggleChecked,
          isPrimaryLocked && styles.primaryToggleLocked,
        ]}
        disabled={isSubmitting || isPrimaryLocked}
        onPress={() => updateField('isPrimary', !values.isPrimary)}
        activeOpacity={0.8}
        accessibilityRole="checkbox"
        accessibilityState={{
          checked: values.isPrimary,
          disabled: isSubmitting || isPrimaryLocked,
        }}
      >
        <View
          style={[
            styles.checkbox,
            values.isPrimary && styles.checkboxChecked,
          ]}
        >
          {values.isPrimary ? (
            <Feather name="check" size={14} color={colors.surface} />
          ) : null}
        </View>

        <View style={styles.primaryToggleText}>
          <Text style={styles.primaryToggleTitle}>
            Definir como empresa principal
          </Text>
          <Text style={styles.primaryToggleDesc}>{primaryDescription}</Text>
        </View>
      </TouchableOpacity>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  banner: {
    marginBottom: 16,
  },
  primaryToggle: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: 8,
  },
  primaryToggleChecked: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryTint,
  },
  primaryToggleLocked: {
    opacity: 0.85,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  primaryToggleText: {
    flex: 1,
    gap: 3,
  },
  primaryToggleTitle: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: colors.primary,
  },
  primaryToggleDesc: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textMuted,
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
