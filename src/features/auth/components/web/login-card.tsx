import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, type TextInput } from 'react-native';
import { router } from 'expo-router';
import { BrandColors, FontFamily } from '@shared';
import { DEMO_USER_EMAIL, DEMO_USER_PASSWORD, queryClient } from '@shared/api';
import { COMPANIES_QUERY_KEY } from '@features/companies/context';
import {
  authenticateWithCredentials,
  getAuthErrorMessage,
  getPostAuthRoute,
} from '../../service';
import type { AuthCardHandle, LoginFormErrors } from '../../types';
import { hasAuthValidationErrors, validateLoginForm } from '../../validation';
import {
  ActionLink,
  AuthCard,
  FeedbackBanner,
  PrimaryButton,
  SwitchNotice,
} from './auth-card';
import { Field } from './field';

export interface LoginCardProps {
  onSwitchToSignup: () => void;
  onForgotPassword?: () => void;
  successNotice?: string | null;
  onDismissNotice?: () => void;
}

export const LoginCard = forwardRef<AuthCardHandle, LoginCardProps>(
  function LoginCard(
    { onSwitchToSignup, onForgotPassword, successNotice, onDismissNotice },
    ref
  ) {
    const identifierRef = useRef<TextInput>(null);
    const passwordRef = useRef<TextInput>(null);
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [errors, setErrors] = useState<LoginFormErrors>({});
    const [apiError, setApiError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useImperativeHandle(
      ref,
      () => ({
        focusFirstField: () => identifierRef.current?.focus(),
      }),
      []
    );

    function handleIdentifierChange(value: string) {
      setIdentifier(value);
      if (errors.identifier) {
        setErrors((prev) => ({ ...prev, identifier: undefined }));
      }
      if (apiError) {
        setApiError(null);
      }
      if (successNotice) {
        onDismissNotice?.();
      }
    }

    function handlePasswordChange(value: string) {
      setPassword(value);
      if (errors.password) {
        setErrors((prev) => ({ ...prev, password: undefined }));
      }
      if (apiError) {
        setApiError(null);
      }
      if (successNotice) {
        onDismissNotice?.();
      }
    }

    async function handleSubmit() {
      if (isSubmitting) return;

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
      <AuthCard
        title="Entrar"
        subtitle="Acesse sua conta com CPF, CNPJ ou e-mail."
      >
        {successNotice ? (
          <FeedbackBanner variant="success" message={successNotice} />
        ) : null}

        {apiError ? (
          <FeedbackBanner variant="error" message={apiError} />
        ) : null}

        <Field
          ref={identifierRef}
          label="CPF, CNPJ ou e-mail"
          value={identifier}
          onChangeText={handleIdentifierChange}
          placeholder="000.000.000-00 ou voce@empresa.com"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          returnKeyType="next"
          editable={!isSubmitting}
          error={errors.identifier}
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <Field
          ref={passwordRef}
          label="Senha"
          value={password}
          onChangeText={handlePasswordChange}
          placeholder="Mínimo de 8 caracteres"
          secure
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="password"
          returnKeyType="done"
          editable={!isSubmitting}
          error={errors.password}
          onSubmitEditing={() => {
            void handleSubmit();
          }}
        />
        <ActionLink
          center
          disabled={isSubmitting}
          onPress={onForgotPassword}
        >
          Esqueci minha senha
        </ActionLink>
        <PrimaryButton
          onPress={() => {
            void handleSubmit();
          }}
          loading={isSubmitting}
          loadingLabel="Entrando..."
        >
          Entrar
        </PrimaryButton>
        <Pressable
          style={({ pressed }) => [
            styles.demoButton,
            pressed && !isSubmitting && styles.demoButtonPressed,
            isSubmitting && styles.demoButtonDisabled,
          ]}
          accessibilityRole="button"
          accessibilityState={{ disabled: isSubmitting }}
          disabled={isSubmitting}
          onPress={() => {
            void handleDemoLogin();
          }}
        >
          <Text style={styles.demoButtonText}>
            Entrar com conta demonstração
          </Text>
        </Pressable>
        <SwitchNotice
          notice="Ainda não tem conta?"
          linkLabel="Criar conta"
          disabled={isSubmitting}
          onSwitch={onSwitchToSignup}
        />
      </AuthCard>
    );
  }
);

const styles = StyleSheet.create({
  demoButton: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BrandColors.darkGreen,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  demoButtonPressed: {
    backgroundColor: '#EEF5EC',
  },
  demoButtonDisabled: {
    opacity: 0.6,
  },
  demoButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 15,
    color: BrandColors.darkGreen,
  },
});
