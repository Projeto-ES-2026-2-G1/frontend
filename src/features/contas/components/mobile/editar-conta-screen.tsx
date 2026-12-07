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
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { loggOut } from '@features/auth/service';
import { BottomTabBar } from '@features/dashboard';
import {
  AppDrawer,
  AppHeader,
  Card,
  IconButton,
  PrimaryButton,
} from '@shared/components';
import { colors } from '@shared/constants';
import { buildContaEdicao, formFromConta } from '../../forms';
import { useContaForm } from '../../hooks/use-conta-form';
import { useContaDetalhe, useUpdateConta } from '../../hooks/use-contas';
import type { ContaDetalhe } from '../../types/contas';
import { ContaAvatar } from './conta-avatar';
import { ContaFormFields } from './conta-form-fields';

const H_PAD = 24;

/* ------------------------------------------------------------------ */
/* Imagem da conta                                                     */
/* ------------------------------------------------------------------ */
function ImageEditor({
  uri,
  onChange,
}: {
  uri: string | null;
  onChange: (uri: string | null) => void;
}) {
  async function handlePick() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) onChange(result.assets[0].uri);
  }

  return (
    <View style={s.imageBlock}>
      <TouchableOpacity
        onPress={handlePick}
        activeOpacity={0.85}
        accessibilityLabel="Alterar imagem da conta"
      >
        <ContaAvatar uri={uri} size={88} />
        <View style={s.cameraBadge}>
          <Feather name="camera" size={14} color={colors.surface} />
        </View>
      </TouchableOpacity>

      <View style={s.imageActions}>
        <TouchableOpacity onPress={handlePick}>
          <Text style={s.actionText}>Alterar imagem</Text>
        </TouchableOpacity>
        {uri ? (
          <TouchableOpacity onPress={() => onChange(null)}>
            <Text style={s.removeText}>Remover imagem</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Formulário (só monta depois que a conta foi carregada)              */
/* ------------------------------------------------------------------ */
function EditarContaForm({
  conta,
  onBack,
  onSuccess,
}: {
  conta: ContaDetalhe;
  onBack?: () => void;
  onSuccess?: () => void;
}) {
  const form = useContaForm(formFromConta(conta));
  const { mutateAsync: updateConta } = useUpdateConta(conta.id);

  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleSubmit() {
    form.markSubmitted();
    setSubmitError(undefined);
    const { tipo } = form.values;
    if (!form.isValid || tipo === null) return;

    setLoading(true);
    try {
      await updateConta(buildContaEdicao(form.values, tipo));
      onSuccess?.();
    } catch {
      setSubmitError('Não foi possível salvar as alterações. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    setMenuOpen(false);
    loggOut();
    router.replace('/login');
  }

  return (
    <SafeAreaView edges={['top']} style={s.safe}>
      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <AppHeader onLogoPress={() => setMenuOpen(true)} />

          <View style={s.titleRow}>
            <IconButton
              icon="arrow-left"
              label="Voltar"
              onPress={() => onBack?.()}
            />
            <Text style={s.title} numberOfLines={1}>
              Editar conta
            </Text>
          </View>

          <ImageEditor uri={form.values.imageUri} onChange={form.setImage} />

          <Card style={s.formCard}>
            <ContaFormFields form={form} />

            {submitError ? <Text style={s.submitError}>{submitError}</Text> : null}

            <PrimaryButton
              title="Salvar alterações"
              onPress={handleSubmit}
              disabled={!form.isValid || !form.isDirty}
              loading={loading}
            />
            <TouchableOpacity style={s.cancel} onPress={onBack}>
              <Text style={s.cancelText}>Cancelar</Text>
            </TouchableOpacity>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomTabBar active={null} />

      <AppDrawer
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeKey="contas"
        onLogout={handleLogout}
      />
    </SafeAreaView>
  );
}

/* ------------------------------------------------------------------ */
/* Tela                                                                */
/* ------------------------------------------------------------------ */
export interface EditarContaScreenMobileProps {
  contaId: string;
  onBack?: () => void;
  onSuccess?: () => void;
}

export function EditarContaScreenMobile({
  contaId,
  onBack,
  onSuccess,
}: EditarContaScreenMobileProps) {
  const { data: conta, isLoading } = useContaDetalhe(contaId);

  if (!conta) {
    return (
      <SafeAreaView edges={['top']} style={[s.safe, s.center]}>
        <Text style={s.muted}>
          {isLoading ? 'Carregando...' : 'Conta não encontrada.'}
        </Text>
        <TouchableOpacity onPress={onBack} style={{ marginTop: 16 }}>
          <Text style={s.actionText}>Voltar</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <EditarContaForm
      key={conta.id}
      conta={conta}
      onBack={onBack}
      onSuccess={onSuccess}
    />
  );
}

export default EditarContaScreenMobile;

const s = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: H_PAD, paddingBottom: 24 },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 24,
  },
  title: { flex: 1, fontSize: 24, fontWeight: '800', color: colors.primary },
  muted: { fontSize: 13, color: colors.textMuted },

  imageBlock: { alignItems: 'center', marginTop: 24, marginBottom: 20 },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageActions: { flexDirection: 'row', gap: 20, marginTop: 12 },
  actionText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  removeText: { fontSize: 13, fontWeight: '700', color: colors.danger },

  formCard: { padding: 24 },
  submitError: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.danger,
    textAlign: 'center',
    marginBottom: 12,
  },
  cancel: { alignSelf: 'center', marginTop: 16, padding: 8 },
  cancelText: { fontSize: 13, fontWeight: '700', color: colors.textMuted },
});