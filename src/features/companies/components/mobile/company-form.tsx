import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton, TextField } from '@shared/components';
import { colors, FontFamily } from '@shared/constants';
import { useCompanies } from '../../context';
import { getCompanyErrorMessage } from '../../service';
import type { Company } from '../../types';
import { hasCompanyFormErrors, maskCnpjInput, toCompanyFormValues, toCompanyPayload, validateCompanyForm } from '../../validation';
import { Action, businessTypes } from './company-controls';

export function CompanyForm({ company, onClose }: { company: Company | null; onClose: () => void }) {
  const { companies, createCompany, updateCompany, isMutating } = useCompanies();
  const first = companies.length === 0;
  const [form, setForm] = useState(() => toCompanyFormValues(company, first));
  const [submitted, setSubmitted] = useState(false);
  const [failure, setFailure] = useState('');
  const errors = validateCompanyForm(form);
  const remote = Boolean(process.env.EXPO_PUBLIC_API_URL?.trim());
  const missingType = remote && !form.businessType;
  const field = (key: 'name' | 'tradeName' | 'cnpj' | 'email') => ({
    value: form[key],
    editable: !isMutating,
    onChangeText: (text: string) => setForm(previous => ({
      ...previous, [key]: key === 'cnpj' ? maskCnpjInput(text) : text,
    })),
  });

  async function save() {
    setSubmitted(true);
    setFailure('');
    if (missingType || hasCompanyFormErrors(errors)) return;
    try {
      const payload = toCompanyPayload(form);
      if (company) await updateCompany(company.id, payload);
      else await createCompany(payload);
      onClose();
    } catch (error) {
      setFailure(getCompanyErrorMessage(error));
    }
  }

  return (
    <Modal visible animationType="slide" onRequestClose={() => { if (!isMutating) onClose(); }}>
      <SafeAreaView style={s.safe}>
        <KeyboardAvoidingView style={s.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
            <View style={s.row}>
              <Text style={s.title}>{company ? 'Editar empresa' : 'Nova empresa'}</Text>
              <Action label="Cancelar" onPress={onClose} disabled={isMutating} />
            </View>
            <TextField label="Nome da empresa" maxLength={120} {...field('name')} error={submitted ? errors.name : undefined} />
            <TextField label="Nome fantasia (opcional)" maxLength={120} {...field('tradeName')} />
            <Text style={s.label}>Tipo de negócio{remote ? '' : ' (opcional)'}</Text>
            <View style={s.choices}>
              {Object.entries(businessTypes).map(([key, label]) => (
                <Action key={key} label={label} selected={form.businessType === key} disabled={isMutating}
                  onPress={() => setForm(previous => ({ ...previous, businessType: !remote && previous.businessType === key ? '' : key }))} />
              ))}
            </View>
            {submitted && missingType && <Text style={s.error}>Selecione o tipo de negócio.</Text>}
            <TextField label="CNPJ (opcional)" keyboardType="number-pad" {...field('cnpj')} error={submitted ? errors.cnpj : undefined} />
            {!remote && <TextField label="E-mail (opcional)" autoCapitalize="none" keyboardType="email-address"
              {...field('email')} error={submitted ? errors.email : undefined} />}
            <View style={s.row}>
              <Text style={s.label}>Definir como empresa principal</Text>
              <Switch accessibilityLabel="Definir como empresa principal" value={form.isPrimary}
                disabled={first || company?.isPrimary || isMutating}
                onValueChange={isPrimary => setForm(previous => ({ ...previous, isPrimary }))} />
            </View>
            {!!failure && <Text accessibilityRole="alert" style={s.error}>{failure}</Text>}
            <PrimaryButton title="Salvar empresa" onPress={save} loading={isMutating} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 20 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 20 },
  title: { flex: 1, fontFamily: FontFamily.title, color: colors.primary, fontSize: 24 },
  label: { flexShrink: 1, color: colors.primary, fontFamily: FontFamily.bodyBold },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 10 },
  error: { color: colors.danger, marginBottom: 12 },
});
