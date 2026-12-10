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
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { DEMO_USER_EMAIL, DEMO_USER_PASSWORD, queryClient } from '@shared/api';
import {
  FeedbackBanner,
  Logo,
  LogoText,
  PrimaryButton,
  TextField,
} from '@shared/components';
import { colors, FontFamily, radius, shadow } from '@shared/constants';
import { COMPANIES_QUERY_KEY } from '@features/companies/context';
import { useIsLoggedIn } from '../../hooks';
import {
  authenticateWithCredentials,
  getAuthErrorMessage,
  getPostAuthRoute,
} from '../../service';
import type { LoginFormErrors } from '../../types';
import {
  hasAuthValidationErrors,
  MIN_PASSWORD_LENGTH,
  validateLoginForm,
} from '../../validation';

export interface LoginScreenMobileProps {
  onLogin?: (login: string, password: string) => void;
  onForgotPassword?: () => void;
  onSignUp?: () => void;
}

export function LoginScreenMobile({
  onLogin,
  onForgotPassword,
  onSignUp,
}: LoginScreenMobileProps) {
  const authenticated = useIsLoggedIn();
  const params = useLocalSearchParams<{ senhaRedefinida?: string }>();
  const identifierRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<LoginFormErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [dismissedNotice, setDismissedNotice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (authenticated && !onLogin) {
    return <Redirect href={getPostAuthRoute()} />;
  }

  const showResetSuccess =
    !dismissedNotice &&
    (params.senhaRedefinida === '1' || params.senhaRedefinida === 'true');

  function handleIdentifierChange(value: string) {
    setIdentifier(value);
    if (errors.identifier) {
      setErrors((prev) => ({ ...prev, identifier: undefined }));
    }
    if (apiError) setApiError(null);
    if (showResetSuccess) setDismissedNotice(true);
  }

  function handlePasswordChange(value: string) {
    setPassword(value);
    if (errors.password) {
      setErrors((prev) => ({ ...prev, password: undefined }));
    }
    if (apiError) setApiError(null);
    if (showResetSuccess) setDismissedNotice(true);
  }

  async function handleLogin() {
    if (isSubmitting) return;

    if (onLogin) {
      onLogin(identifier, password);
      return;
    }

    const validationErrors = validateLoginForm({ identifier, password });
    setErrors(validationErrors);
    setApiError(null);

    if (hasAuthValidationErrors(validationErrors)) {
      if (validationErrors.identifier) {
        identifierRef.current?.focus();
      } else if (validationErrors.password) {
        passwordRef.current?.focus();
      }
      return;
    }

    setIsSubmitting(true);
    try {
      await authenticateWithCredentials({ identifier, password });
      await queryClient.invalidateQueries({ queryKey: COMPANIES_QUERY_KEY });
      router.replace(getPostAuthRoute());
    } catch (error) {
      setApiError(
        getAuthErrorMessage(
          error,
          'Não foi possível entrar na sua conta. Tente novamente.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDemoLogin() {
    if (isSubmitting) return;

    if (onLogin) {
      onLogin(DEMO_USER_EMAIL, DEMO_USER_PASSWORD);
      return;
    }

    setIdentifier(DEMO_USER_EMAIL);
    setPassword(DEMO_USER_PASSWORD);
    setErrors({});
    setApiError(null);
    setIsSubmitting(true);

    try {
      await authenticateWithCredentials({
        identifier: DEMO_USER_EMAIL,
        password: DEMO_USER_PASSWORD,
      });
      await queryClient.invalidateQueries({ queryKey: COMPANIES_QUERY_KEY });
      router.replace(getPostAuthRoute());
    } catch (error) {
      setApiError(
        getAuthErrorMessage(
          error,
          'Não foi possível entrar na conta demonstração. Tente novamente.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  }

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
            <Text style={styles.title}>Entrar</Text>
            <Text style={styles.subtitle}>
              Acesse sua conta com CPF, CNPJ ou e-mail.
            </Text>

            {showResetSuccess ? (
              <FeedbackBanner
                variant="success"
                message="Senha redefinida com sucesso! Entre com sua nova senha."
                onDismiss={() => setDismissedNotice(true)}
                style={styles.banner}
              />
            ) : null}

            {apiError ? (
              <FeedbackBanner
                variant="error"
                message={apiError}
                onDismiss={() => setApiError(null)}
                style={styles.banner}
              />
            ) : null}

            <TextField
              ref={identifierRef}
              label="CPF, CNPJ ou e-mail"
              placeholder="000.000.000-00 ou voce@empresa.com"
              value={identifier}
              onChangeText={handleIdentifierChange}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              keyboardType="email-address"
              returnKeyType="next"
              editable={!isSubmitting}
              error={errors.identifier}
              onSubmitEditing={() => passwordRef.current?.focus()}
              style={styles.loginInput}
            />

            <TextField
              ref={passwordRef}
              label="Senha"
              placeholder={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres`}
              value={password}
              onChangeText={handlePasswordChange}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              returnKeyType="done"
              editable={!isSubmitting}
              error={errors.password}
              onSubmitEditing={() => {
                void handleLogin();
              }}
              secureToggle
            />

            <TouchableOpacity
              style={styles.forgot}
              disabled={isSubmitting}
              onPress={() =>
                onForgotPassword
                  ? onForgotPassword()
                  : router.push('/recuperar-senha')
              }
              accessibilityRole="button"
              accessibilityLabel="Esqueci minha senha"
            >
              <Text style={styles.forgotText}>Esqueci minha senha</Text>
            </TouchableOpacity>

            <PrimaryButton
              title={isSubmitting ? 'Entrando...' : 'Entrar'}
              onPress={() => {
                void handleLogin();
              }}
              loading={isSubmitting}
            />

            <TouchableOpacity
              style={[
                styles.demoButton,
                isSubmitting && styles.demoButtonDisabled,
              ]}
              disabled={isSubmitting}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Entrar com conta demonstração"
              onPress={() => {
                void handleDemoLogin();
              }}
            >
              <Text style={styles.demoButtonText}>
                Entrar com conta demonstração
              </Text>
            </TouchableOpacity>

            <Text style={styles.signup}>
              Não tem uma conta?{' '}
              <Text
                style={styles.signupLink}
                onPress={() => {
                  if (isSubmitting) return;
                  if (onSignUp) {
                    onSignUp();
                  } else {
                    router.push('/cadastro');
                  }
                }}
              >
                Criar conta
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

export default LoginScreenMobile;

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
  title: {
    fontFamily: FontFamily.title,
    fontSize: 32,
    color: colors.primary,
  },
  subtitle: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: colors.text,
    marginTop: 4,
    marginBottom: 22,
  },
  banner: {
    marginBottom: 16,
  },
  loginInput: { fontSize: 15 },
  forgot: {
    alignSelf: 'flex-end',
    marginTop: -6,
    marginBottom: 20,
  },
  forgotText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.primary,
  },
  demoButton: {
    height: 48,
    marginTop: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  demoButtonDisabled: {
    opacity: 0.6,
  },
  demoButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: colors.primary,
  },
  signup: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 22,
  },
  signupLink: {
    fontFamily: FontFamily.bodyBold,
    color: colors.primary,
  },
  secure: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 28,
  },
  secureText: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    color: colors.textMuted,
  },
});
