import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type TextInput } from 'react-native';
import { router } from 'expo-router';
import { BrandColors, FontFamily } from '@shared';
import { queryClient } from '@shared/api';
import { COMPANIES_QUERY_KEY } from '@features/companies/context';
import {
  getAuthErrorMessage,
  getPostAuthRoute,
  registerWithInitialCompany,
} from '../../service';
import {
  BUSINESS_TYPE_OPTIONS,
  type AuthCardHandle,
  type AuthSession,
  type BusinessType,
  type SignupFormErrors,
  type SignupFormValues,
} from '../../types';
import {
  hasAuthValidationErrors,
  maskCompanyCnpjInput,
  maskCpfOrCnpjInput,
  maskPhoneInput,
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  toRegisterWithCompanyPayload,
  validateSignupForm,
} from '../../validation';
import {
  AuthCard,
  FeedbackBanner,
  PrimaryButton,
  SwitchNotice,
} from './auth-card';
import { Field } from './field';

export interface SignupCardProps {
  onSwitchToLogin: () => void;
}

const INITIAL_VALUES: SignupFormValues = {
  name: '',
  document: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  companyName: '',
  fantasyName: '',
  businessType: '',
  companyCnpj: '',
};

/**
 * Card "Criar conta" (`#card-cadastro`): cadastro inicial do usuário e
 * vínculo da primeira empresa (`primaryCompany: true`) em chamada sequencial.
 */
export const SignupCard = forwardRef<AuthCardHandle, SignupCardProps>(
  function SignupCard({ onSwitchToLogin }, ref) {
    const nameRef = useRef<TextInput>(null);
    const documentRef = useRef<TextInput>(null);
    const emailRef = useRef<TextInput>(null);
    const phoneRef = useRef<TextInput>(null);
    const passwordRef = useRef<TextInput>(null);
    const confirmPasswordRef = useRef<TextInput>(null);
    const companyNameRef = useRef<TextInput>(null);
    const fantasyNameRef = useRef<TextInput>(null);
    const companyCnpjRef = useRef<TextInput>(null);

    const [values, setValues] = useState<SignupFormValues>(INITIAL_VALUES);
    const [errors, setErrors] = useState<SignupFormErrors>({});
    const [apiError, setApiError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [pendingSession, setPendingSession] = useState<AuthSession | null>(
      null
    );

    useImperativeHandle(
      ref,
      () => ({
        focusFirstField: () => nameRef.current?.focus(),
      }),
      []
    );

    function updateField<K extends keyof SignupFormValues>(
      field: K,
      value: SignupFormValues[K]
    ) {
      setValues((prev) => ({ ...prev, [field]: value }));
      if (errors[field]) {
        setErrors((prev) => ({ ...prev, [field]: undefined }));
      }
      if (apiError) {
        setApiError(null);
      }
    }

    function handleSelectBusinessType(option: BusinessType) {
      updateField(
        'businessType',
        values.businessType === option ? '' : option
      );
    }

    function focusFirstInvalidField(validationErrors: SignupFormErrors) {
      if (validationErrors.name) {
        nameRef.current?.focus();
      } else if (validationErrors.document) {
        documentRef.current?.focus();
      } else if (validationErrors.email) {
        emailRef.current?.focus();
      } else if (validationErrors.phone) {
        phoneRef.current?.focus();
      } else if (validationErrors.password) {
        passwordRef.current?.focus();
      } else if (validationErrors.confirmPassword) {
        confirmPasswordRef.current?.focus();
      } else if (validationErrors.companyName) {
        companyNameRef.current?.focus();
      } else if (validationErrors.fantasyName) {
        fantasyNameRef.current?.focus();
      } else if (validationErrors.companyCnpj) {
        companyCnpjRef.current?.focus();
      }
    }

    async function handleSubmit() {
      if (isSubmitting) return;

      const validationErrors = validateSignupForm(values);
      setErrors(validationErrors);
      setApiError(null);

      if (hasAuthValidationErrors(validationErrors)) {
        focusFirstInvalidField(validationErrors);
        return;
      }

      setIsSubmitting(true);
      try {
        await registerWithInitialCompany(toRegisterWithCompanyPayload(values), {
          existingSession: pendingSession,
          onUserRegistered: (session) => {
            setPendingSession(session);
          },
        });
        setPendingSession(null);
        await queryClient.invalidateQueries({ queryKey: COMPANIES_QUERY_KEY });
        router.replace(getPostAuthRoute());
      } catch (error) {
        setApiError(
          getAuthErrorMessage(
            error,
            'Não foi possível concluir seu cadastro. Tente novamente.'
          )
        );
      } finally {
        setIsSubmitting(false);
      }
    }

    function handleSwitchToLogin() {
      setPendingSession(null);
      setApiError(null);
      onSwitchToLogin();
    }

    const userFieldsLocked = isSubmitting || pendingSession !== null;

    return (
      <AuthCard
        title="Criar conta"
        subtitle="Preencha seus dados e cadastre sua primeira empresa para começar."
      >
        {apiError ? (
          <FeedbackBanner variant="error" message={apiError} />
        ) : null}

        {pendingSession ? (
          <FeedbackBanner
            variant="info"
            title="Conta criada"
            message="Seus dados pessoais já foram salvos. Revise os dados da primeira empresa abaixo e clique em Cadastrar para concluir."
          />
        ) : null}

        {/* Seção 1: Dados do usuário */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Seus dados</Text>
            <Text style={styles.sectionSubtitle}>
              Informações de acesso pessoal
            </Text>
          </View>

          <Field
            ref={nameRef}
            label="Nome completo *"
            value={values.name}
            onChangeText={(text) => updateField('name', text)}
            placeholder="Como você quer ser chamado"
            autoComplete="name"
            maxLength={MAX_NAME_LENGTH}
            returnKeyType="next"
            editable={!userFieldsLocked}
            error={errors.name}
            onSubmitEditing={() => documentRef.current?.focus()}
          />

          <Field
            ref={documentRef}
            label="CPF ou CNPJ (opcional)"
            value={values.document}
            onChangeText={(text) =>
              updateField('document', maskCpfOrCnpjInput(text))
            }
            placeholder="000.000.000-00"
            inputMode="numeric"
            keyboardType="numeric"
            maxLength={18}
            returnKeyType="next"
            editable={!userFieldsLocked}
            error={errors.document}
            helperText="Opcional · 11 dígitos (CPF) ou 14 dígitos (CNPJ) se preenchido"
            onSubmitEditing={() => emailRef.current?.focus()}
          />

          <Field
            ref={emailRef}
            label="E-mail pessoal *"
            value={values.email}
            onChangeText={(text) => updateField('email', text)}
            placeholder="voce@email.com"
            inputMode="email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            maxLength={MAX_EMAIL_LENGTH}
            returnKeyType="next"
            editable={!userFieldsLocked}
            error={errors.email}
            onSubmitEditing={() => phoneRef.current?.focus()}
          />

          <Field
            ref={phoneRef}
            label="Telefone"
            value={values.phone}
            onChangeText={(text) =>
              updateField('phone', maskPhoneInput(text))
            }
            placeholder="(00) 00000-0000"
            inputMode="tel"
            keyboardType="phone-pad"
            autoComplete="tel"
            maxLength={15}
            returnKeyType="next"
            editable={!userFieldsLocked}
            error={errors.phone}
            helperText="Opcional · com DDD"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />

          <Field
            ref={passwordRef}
            label="Senha *"
            value={values.password}
            onChangeText={(text) => updateField('password', text)}
            placeholder="Entre 8 e 72 caracteres"
            secure
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            maxLength={MAX_PASSWORD_LENGTH}
            returnKeyType="next"
            editable={!userFieldsLocked}
            error={errors.password}
            onSubmitEditing={() => confirmPasswordRef.current?.focus()}
          />

          <Field
            ref={confirmPasswordRef}
            label="Confirmar senha *"
            value={values.confirmPassword}
            onChangeText={(text) => updateField('confirmPassword', text)}
            placeholder="Repita a senha"
            secure
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            maxLength={MAX_PASSWORD_LENGTH}
            returnKeyType="next"
            editable={!userFieldsLocked}
            error={errors.confirmPassword}
            onSubmitEditing={() => companyNameRef.current?.focus()}
          />
        </View>

        <View style={styles.divider} />

        {/* Seção 2: Primeira empresa */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Primeira empresa</Text>
            <Text style={styles.sectionSubtitle}>
              Será vinculada como sua empresa principal
            </Text>
          </View>

          <Field
            ref={companyNameRef}
            label="Nome da empresa *"
            value={values.companyName}
            onChangeText={(text) => updateField('companyName', text)}
            placeholder="Ex.: Studio Criativo Ltda"
            maxLength={MAX_NAME_LENGTH}
            returnKeyType="next"
            editable={!isSubmitting}
            error={errors.companyName}
            onSubmitEditing={() => fantasyNameRef.current?.focus()}
          />

          <Field
            ref={fantasyNameRef}
            label="Nome fantasia"
            value={values.fantasyName}
            onChangeText={(text) => updateField('fantasyName', text)}
            placeholder="Opcional"
            maxLength={MAX_NAME_LENGTH}
            returnKeyType="next"
            editable={!isSubmitting}
            error={errors.fantasyName}
            onSubmitEditing={() => companyCnpjRef.current?.focus()}
          />

          <View style={styles.selectorGroup}>
            <Text style={styles.selectorLabel}>Tipo de negócio</Text>
            <View style={styles.chipsRow} accessibilityRole="radiogroup">
              {BUSINESS_TYPE_OPTIONS.map((option) => {
                const isSelected = values.businessType === option.value;
                return (
                  <Pressable
                    key={option.value}
                    style={({ pressed }) => [
                      styles.chip,
                      isSelected && styles.chipSelected,
                      pressed && !isSubmitting && styles.chipPressed,
                      isSubmitting && styles.chipDisabled,
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{
                      selected: isSelected,
                      disabled: isSubmitting,
                    }}
                    disabled={isSubmitting}
                    onPress={() => handleSelectBusinessType(option.value)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        isSelected && styles.chipTextSelected,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {errors.businessType ? (
              <Text style={styles.selectorError} accessibilityRole="alert">
                {errors.businessType}
              </Text>
            ) : (
              <Text style={styles.selectorHelper}>
                Opcional · se não selecionar, será salvo como Outros
              </Text>
            )}
          </View>

          <Field
            ref={companyCnpjRef}
            label="CNPJ da empresa"
            value={values.companyCnpj}
            onChangeText={(text) =>
              updateField('companyCnpj', maskCompanyCnpjInput(text))
            }
            placeholder="00.000.000/0000-00"
            inputMode="numeric"
            keyboardType="numeric"
            maxLength={18}
            returnKeyType="done"
            editable={!isSubmitting}
            error={errors.companyCnpj}
            helperText="Opcional · 14 dígitos se preenchido"
            onSubmitEditing={() => {
              void handleSubmit();
            }}
          />
        </View>

        <PrimaryButton
          onPress={() => {
            void handleSubmit();
          }}
          loading={isSubmitting}
          loadingLabel="Cadastrando..."
        >
          Cadastrar
        </PrimaryButton>

        <SwitchNotice
          notice="Já tem conta?"
          linkLabel="Entrar"
          disabled={isSubmitting}
          onSwitch={handleSwitchToLogin}
        />
      </AuthCard>
    );
  }
);

const styles = StyleSheet.create({
  section: {
    gap: 16,
  },
  sectionHeader: {
    gap: 2,
  },
  sectionTitle: {
    fontFamily: FontFamily.title,
    fontSize: 18,
    color: BrandColors.darkGreen,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  divider: {
    height: 1,
    backgroundColor: BrandColors.lightGray,
  },
  selectorGroup: {
    gap: 8,
  },
  selectorLabel: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 15,
    color: BrandColors.text,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: BrandColors.darkGreen,
  },
  chipPressed: {
    opacity: 0.85,
  },
  chipDisabled: {
    opacity: 0.65,
  },
  chipText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 14,
    color: BrandColors.text,
  },
  chipTextSelected: {
    fontFamily: FontFamily.bodyBold,
    color: BrandColors.white,
  },
  selectorHelper: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 18,
    color: BrandColors.textSoft,
  },
  selectorError: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
    color: BrandColors.toPayText,
  },
});
