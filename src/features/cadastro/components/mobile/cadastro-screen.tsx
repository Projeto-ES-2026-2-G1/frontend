/**
 * SimpliMei — Tela de Cadastro Mobile (integrada ao fluxo real/mock de autenticação e primeira empresa)
 */
import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type TextInput,
} from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { queryClient } from '@shared/api';
import {
  FeedbackBanner,
  Logo,
  LogoText,
  PrimaryButton,
  TextField,
} from '@shared/components';
import { colors, FontFamily, radius, shadow } from '@shared/constants';
import {
  BUSINESS_TYPE_OPTIONS,
  getAuthErrorMessage,
  getPostAuthRoute,
  hasAuthValidationErrors,
  maskCompanyCnpjInput,
  maskCpfOrCnpjInput,
  maskPhoneInput,
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  registerWithInitialCompany,
  toRegisterWithCompanyPayload,
  useIsLoggedIn,
  validateSignupForm,
  type AuthSession,
  type BusinessType,
  type SignupFormErrors,
  type SignupFormValues,
} from '@features/auth';
import { COMPANIES_QUERY_KEY } from '@features/companies/context';

export interface CadastroScreenMobileProps {
  onGoToLogin?: () => void;
  onSuccess?: () => void;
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

export function CadastroScreenMobile({
  onGoToLogin,
  onSuccess,
}: CadastroScreenMobileProps) {
  const authenticated = useIsLoggedIn();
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
  const [pendingSession, setPendingSession] = useState<AuthSession | null>(null);

  if (authenticated && !pendingSession) {
    return <Redirect href={getPostAuthRoute()} />;
  }

  function updateField<K extends keyof SignupFormValues>(
    field: K,
    value: SignupFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (apiError) setApiError(null);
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
      if (onSuccess) {
        onSuccess();
      } else {
        router.replace(getPostAuthRoute());
      }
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

  function handleGoToLogin() {
    if (isSubmitting) return;
    setPendingSession(null);
    setApiError(null);
    if (onGoToLogin) {
      onGoToLogin();
    } else {
      router.replace('/login');
    }
  }

  const userFieldsLocked = isSubmitting || pendingSession !== null;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerColumn}>
            <Logo size={90} />
            <LogoText size={32} style={{ marginTop: 12 }} />
            <Text style={styles.tagline}>Seu financeiro na palma da mão.</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.title}>Criar conta</Text>
            <Text style={styles.subtitle}>
              Preencha seus dados e cadastre sua primeira empresa para começar.
            </Text>

            {apiError ? (
              <FeedbackBanner
                variant="error"
                message={apiError}
                onDismiss={() => setApiError(null)}
                style={styles.banner}
              />
            ) : null}

            {pendingSession ? (
              <FeedbackBanner
                variant="info"
                title="Conta criada"
                message="Seus dados pessoais já foram salvos. Revise os dados da primeira empresa abaixo e toque em Concluir cadastro."
                style={styles.banner}
              />
            ) : null}

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Seus dados</Text>
              <Text style={styles.sectionSubtitle}>
                Informações de acesso pessoal
              </Text>
            </View>

            <TextField
              ref={nameRef}
              label="Nome completo *"
              placeholder="Como você quer ser chamado"
              value={values.name}
              onChangeText={(text) => updateField('name', text)}
              autoCapitalize="words"
              autoComplete="name"
              maxLength={MAX_NAME_LENGTH}
              returnKeyType="next"
              editable={!userFieldsLocked}
              error={errors.name}
              onSubmitEditing={() => documentRef.current?.focus()}
            />

            <TextField
              ref={documentRef}
              label="CPF ou CNPJ (opcional)"
              placeholder="000.000.000-00"
              value={values.document}
              onChangeText={(text) =>
                updateField('document', maskCpfOrCnpjInput(text))
              }
              keyboardType="number-pad"
              maxLength={18}
              returnKeyType="next"
              editable={!userFieldsLocked}
              error={errors.document}
              onSubmitEditing={() => emailRef.current?.focus()}
              style={styles.documentInput}
            />

            <TextField
              ref={emailRef}
              label="E-mail *"
              placeholder="voce@dominio.com"
              value={values.email}
              onChangeText={(text) => updateField('email', text)}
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

            <TextField
              ref={phoneRef}
              label="Telefone (opcional)"
              placeholder="(83) 99999-9999"
              value={values.phone}
              onChangeText={(text) =>
                updateField('phone', maskPhoneInput(text))
              }
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              maxLength={15}
              returnKeyType="next"
              editable={!userFieldsLocked}
              error={errors.phone}
              onSubmitEditing={() => passwordRef.current?.focus()}
            />

            <TextField
              ref={passwordRef}
              label="Senha *"
              placeholder={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres`}
              value={values.password}
              onChangeText={(text) => updateField('password', text)}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={MAX_PASSWORD_LENGTH}
              returnKeyType="next"
              editable={!userFieldsLocked}
              error={errors.password}
              onSubmitEditing={() => confirmPasswordRef.current?.focus()}
              secureToggle
            />

            <TextField
              ref={confirmPasswordRef}
              label="Confirmar senha *"
              placeholder="Repita sua senha"
              value={values.confirmPassword}
              onChangeText={(text) => updateField('confirmPassword', text)}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={MAX_PASSWORD_LENGTH}
              returnKeyType="next"
              editable={!userFieldsLocked}
              error={errors.confirmPassword}
              onSubmitEditing={() => companyNameRef.current?.focus()}
              secureToggle
            />

            <View style={styles.sectionDivider} />

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Sua primeira empresa</Text>
              <Text style={styles.sectionSubtitle}>
                Será vinculada como empresa principal
              </Text>
            </View>

            <TextField
              ref={companyNameRef}
              label="Nome da empresa *"
              placeholder="Nome da primeira empresa"
              value={values.companyName}
              onChangeText={(text) => updateField('companyName', text)}
              autoCapitalize="words"
              maxLength={MAX_NAME_LENGTH}
              returnKeyType="next"
              editable={!isSubmitting}
              error={errors.companyName}
              onSubmitEditing={() => fantasyNameRef.current?.focus()}
            />

            <TextField
              ref={fantasyNameRef}
              label="Nome fantasia (opcional)"
              placeholder="Como sua empresa é conhecida"
              value={values.fantasyName}
              onChangeText={(text) => updateField('fantasyName', text)}
              autoCapitalize="words"
              maxLength={MAX_NAME_LENGTH}
              returnKeyType="next"
              editable={!isSubmitting}
              error={errors.fantasyName}
              onSubmitEditing={() => companyCnpjRef.current?.focus()}
            />

            <View style={styles.businessTypeField}>
              <Text style={styles.fieldLabel}>Tipo de negócio (opcional)</Text>
              <View style={styles.businessTypeRow}>
                {BUSINESS_TYPE_OPTIONS.map((option) => {
                  const selected = values.businessType === option.value;
                  return (
                    <TouchableOpacity
                      key={option.value}
                      style={[
                        styles.businessChip,
                        selected && styles.businessChipSelected,
                      ]}
                      disabled={isSubmitting}
                      onPress={() => handleSelectBusinessType(option.value)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                    >
                      <Text
                        style={[
                          styles.businessChipText,
                          selected && styles.businessChipTextSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {errors.businessType ? (
                <Text style={styles.fieldError}>{errors.businessType}</Text>
              ) : null}
            </View>

            <TextField
              ref={companyCnpjRef}
              label="CNPJ da empresa (opcional)"
              placeholder="00.000.000/0000-00"
              value={values.companyCnpj}
              onChangeText={(text) =>
                updateField('companyCnpj', maskCompanyCnpjInput(text))
              }
              keyboardType="number-pad"
              maxLength={18}
              returnKeyType="done"
              editable={!isSubmitting}
              error={errors.companyCnpj}
              onSubmitEditing={() => {
                void handleSubmit();
              }}
              style={styles.documentInput}
            />

            <PrimaryButton
              title={
                pendingSession ? 'Concluir cadastro' : 'Criar conta'
              }
              onPress={() => {
                void handleSubmit();
              }}
              loading={isSubmitting}
            />

            <Text style={styles.footerText}>
              Já tem uma conta?{' '}
              <Text
                style={styles.link}
                onPress={handleGoToLogin}
                accessibilityRole="link"
              >
                Entrar
              </Text>
            </Text>
          </View>

          <View style={styles.secure}>
            <Feather name="lock" size={13} color={colors.textMuted} />
            <Text style={styles.secureText}>Seus dados estão seguros.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export default CadastroScreenMobile;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: colors.background },
  container: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingTop: 48,
    paddingBottom: 24,
  },
  headerColumn: { alignItems: 'center', marginBottom: 24 },
  tagline: {
    marginTop: 8,
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: colors.textMuted,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 24,
    ...shadow,
  },
  title: { fontFamily: FontFamily.title, fontSize: 32, color: colors.primary },
  subtitle: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: colors.text,
    marginTop: 4,
    marginBottom: 20,
    lineHeight: 19,
  },
  banner: {
    marginBottom: 16,
  },
  sectionHeader: {
    marginBottom: 14,
  },
  sectionTitle: {
    fontFamily: FontFamily.title,
    fontSize: 16,
    color: colors.primary,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 14,
  },
  documentInput: { fontSize: 15 },
  businessTypeField: {
    marginBottom: 18,
  },
  fieldLabel: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.primary,
    marginBottom: 8,
  },
  businessTypeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  businessChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  businessChipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  businessChipText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: colors.text,
  },
  businessChipTextSelected: {
    fontFamily: FontFamily.bodyBold,
    color: colors.surface,
  },
  fieldError: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.danger,
    marginTop: 6,
  },
  footerText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 24,
  },
  link: { fontFamily: FontFamily.bodyBold, color: colors.primary },
  secure: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 28,
  },
  secureText: { fontFamily: FontFamily.body, fontSize: 11, color: colors.textMuted },
});
