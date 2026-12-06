import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Logo, LogoText, PrimaryButton } from '@shared/components';
import { colors, FontFamily, radius, shadow } from '@shared/constants';
import { INITIAL_FORM, buildNovaConta } from '../../forms';
import { useContaForm } from '../../hooks/use-conta-form';
import { useCreateConta } from '../../hooks/use-contas';
import { ContaFormFields } from './conta-form-fields';

export interface AdicionarContaScreenMobileProps {
  onBack?: () => void;
  onSuccess?: () => void;
}

export function AdicionarContaScreenMobile({
  onBack,
  onSuccess,
}: AdicionarContaScreenMobileProps) {
  const form = useContaForm(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();
  const { mutateAsync: createConta } = useCreateConta();

  async function handleSubmit() {
    form.markSubmitted();
    setSubmitError(undefined);
    const { tipo } = form.values;
    if (!form.isValid || tipo === null) return;

    setLoading(true);
    try {
      await createConta(buildNovaConta(form.values, tipo));
      onSuccess?.();
    } catch {
      setSubmitError('Não foi possível adicionar a conta. Tente novamente.');
    } finally {
      setLoading(false);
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
            <TouchableOpacity
              style={styles.back}
              onPress={onBack}
              accessibilityRole="button"
            >
              <Feather name="chevron-left" size={16} color={colors.primary} />
              <Text style={styles.backText}>Voltar</Text>
            </TouchableOpacity>

            <Text style={styles.title}>Adicionar conta</Text>
            <Text style={styles.subtitle}>Preencha os dados para começar a usar.</Text>

            <ContaFormFields form={form} />

            {submitError ? <Text style={styles.submitError}>{submitError}</Text> : null}

            <PrimaryButton
              title="Adicionar conta"
              onPress={handleSubmit}
              disabled={!form.isValid}
              loading={loading}
            />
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

export default AdicionarContaScreenMobile;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: colors.background },
  container: {
    flexGrow: 1,
    // A rota é compartilhada com a web: limita a largura para não esticar.
    width: '100%',
    maxWidth: 390,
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
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  backText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: colors.primary,
    marginLeft: 4,
  },
  title: { fontFamily: FontFamily.title, fontSize: 32, color: colors.primary },
  subtitle: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: colors.text,
    marginTop: 4,
    marginBottom: 24,
  },
  submitError: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.danger,
    textAlign: 'center',
    marginBottom: 12,
  },
  secure: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 28,
  },
  secureText: { fontFamily: FontFamily.body, fontSize: 11, color: colors.textMuted },
});