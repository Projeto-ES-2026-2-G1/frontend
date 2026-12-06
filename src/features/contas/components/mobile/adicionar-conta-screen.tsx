import React, { useMemo, useState } from 'react';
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
import { useCompanies } from '@features/dashboard/hooks/use-dashboard-data';
import type { Company } from '@features/dashboard/types/overview';
import {
  ActionSheet,
  Logo,
  LogoText,
  PrimaryButton,
  SelectField,
  TextField,
  type ActionSheetOption,
} from '@shared/components';
import { colors, FontFamily, radius, shadow } from '@shared/constants';
import {
  INITIAL_FORM,
  buildNovaConta,
  maskCurrency,
  validateConta,
  type ContaForm,
} from '../../forms';
import { useCreateConta } from '../../hooks/use-contas';
import type { TipoConta } from '../../types/contas';

type TextKey = 'nome' | 'saldo' | 'instituicao';

const NO_COMPANIES: Company[] = [];

const TIPO_OPTIONS: ActionSheetOption<TipoConta>[] = [
  { key: 'Pessoal', label: 'Pessoal', icon: 'user' },
  { key: 'Empresarial', label: 'Empresarial', icon: 'briefcase' },
];

export interface AdicionarContaScreenMobileProps {
  onBack?: () => void;
  onSuccess?: () => void;
}

export function AdicionarContaScreenMobile({
  onBack,
  onSuccess,
}: AdicionarContaScreenMobileProps) {
  const [form, setForm] = useState<ContaForm>(INITIAL_FORM);
  const [touched, setTouched] = useState<Partial<Record<keyof ContaForm, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [tipoOpen, setTipoOpen] = useState(false);
  const [empresaOpen, setEmpresaOpen] = useState(false);

  const { mutateAsync: createConta } = useCreateConta();

  const { data: companiesData } = useCompanies();
  const companies = companiesData ?? NO_COMPANIES;

  const empresaOptions = useMemo<ActionSheetOption<string>[]>(
    () =>
      companies.map((c) => ({
        key: c.id,
        label: c.isPrimary ? `${c.name} (principal)` : c.name,
        icon: 'briefcase',
      })),
    [companies],
  );
  const empresaNome = companies.find((c) => c.id === form.empresaId)?.name;

  const errors = useMemo(() => validateConta(form), [form]);
  const canSubmit =
    form.nome.trim() !== '' &&
    form.tipo !== null &&
    (form.tipo !== 'Empresarial' || form.empresaId !== null);

  const showError = (key: keyof ContaForm) =>
    submitted || touched[key] ? errors[key] : undefined;

  const bind = (key: TextKey, mask?: (value: string) => string) => ({
    value: form[key],
    onChangeText: (v: string) =>
      setForm((prev) => ({ ...prev, [key]: mask ? mask(v) : v })),
    onBlur: () => setTouched((prev) => ({ ...prev, [key]: true })),
    error: showError(key),
  });

  function handleSelectTipo(tipo: TipoConta) {
    setForm((prev) => ({
      ...prev,
      tipo,
      empresaId: tipo === 'Empresarial' ? prev.empresaId : null,
    }));
    setTipoOpen(false);
  }

  function handleSelectEmpresa(empresaId: string) {
    setForm((prev) => ({ ...prev, empresaId }));
    setEmpresaOpen(false);
  }

  async function handleSubmit() {
    setSubmitted(true);
    setSubmitError(undefined);
    if (Object.keys(errors).length > 0 || form.tipo === null) return;

    setLoading(true);
    try {
      await createConta(buildNovaConta(form, form.tipo));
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

            <TextField
              label="Nome da conta"
              placeholder="Como você quer chamar sua conta"
              {...bind('nome')}
            />
            <TextField
              label="Saldo inicial"
              placeholder="R$ 0,00"
              keyboardType="number-pad"
              {...bind('saldo', maskCurrency)}
            />
            <TextField
              label="Instituição financeira (opcional)"
              placeholder="Nome da instituição bancária"
              {...bind('instituicao')}
            />
            <SelectField
              label="Tipo"
              value={form.tipo ?? undefined}
              error={showError('tipo')}
              onPress={() => setTipoOpen(true)}
            />
            {form.tipo === 'Empresarial' && (
              <SelectField
                label="Empresa"
                value={empresaNome}
                placeholder={
                  companies.length === 0 ? 'Nenhuma empresa cadastrada' : 'Selecionar'
                }
                error={showError('empresaId')}
                onPress={() => setEmpresaOpen(true)}
              />
            )}

            {submitError ? <Text style={styles.submitError}>{submitError}</Text> : null}

            <PrimaryButton
              title="Adicionar conta"
              onPress={handleSubmit}
              disabled={!canSubmit}
              loading={loading}
            />
          </View>

          <View style={styles.secure}>
            <Feather name="lock" size={13} color={colors.textMuted} />
            <Text style={styles.secureText}>Seus dados estão seguros.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <ActionSheet
        visible={tipoOpen}
        onClose={() => setTipoOpen(false)}
        title="Tipo da conta"
        options={TIPO_OPTIONS}
        selectedKey={form.tipo ?? undefined}
        onSelect={handleSelectTipo}
      />
      <ActionSheet
        visible={empresaOpen}
        onClose={() => setEmpresaOpen(false)}
        title="Empresa"
        options={empresaOptions}
        emptyText="Nenhuma empresa cadastrada. Cadastre uma empresa para criar contas empresariais."
        selectedKey={form.empresaId ?? undefined}
        onSelect={handleSelectEmpresa}
      />
    </SafeAreaView>
  );
}

export default AdicionarContaScreenMobile;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: colors.background },
  container: {
    flexGrow: 1,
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