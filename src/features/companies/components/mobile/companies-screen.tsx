import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, FontFamily, radius } from '@shared/constants';
import { PrimaryButton } from '@shared/components';
import { isLoggedIn } from '@features/auth/service';
import { useCompanies } from '../../context';
import { getCompanyErrorMessage } from '../../service';
import type { Company } from '../../types';
import { maskCnpjInput } from '../../validation';
import { Action, ActiveCompanySelector, businessTypes } from './company-controls';
import { CompanyForm } from './company-form';

export function CompaniesScreenMobile() {
  const { companies, activeCompanyId, setActiveCompanyId, setPrimaryCompany, isLoading,
    isMutating, error, reloadCompanies } = useCompanies();
  // undefined fecha o formulário; null abre uma empresa nova.
  const [editing, setEditing] = useState<Company | null | undefined>(undefined);
  const [failure, setFailure] = useState('');
  if (!isLoggedIn()) return <Redirect href="/login" />;

  async function makePrimary(id: string) {
    setFailure('');
    try {
      await setPrimaryCompany(id);
    } catch (cause) {
      setFailure(getCompanyErrorMessage(cause));
    }
  }

  return (
    <SafeAreaView style={s.safe}>
      <FlatList data={companies} keyExtractor={item => item.id} contentContainerStyle={s.content}
        ListHeaderComponent={<View style={s.header}>
          <Action label="Voltar ao painel" onPress={() => router.canGoBack() ? router.back() : router.replace('/dashboard')} />
          <Text accessibilityRole="header" style={s.title}>Empresas</Text>
          <ActiveCompanySelector />
          <PrimaryButton title="Nova empresa" disabled={isLoading || Boolean(error) || isMutating} onPress={() => setEditing(null)} />
          {!!(failure || error) && <Text accessibilityRole="alert" style={s.error}>{failure || error}</Text>}
          {error && <Action label="Tentar novamente" onPress={reloadCompanies} />}
        </View>}
        ListEmptyComponent={isLoading ? <ActivityIndicator color={colors.primary} /> :
          !error ? <Text style={s.detail}>Nenhuma empresa cadastrada.</Text> : null}
        renderItem={({ item }) => (
          <View style={s.card}>
            <Text style={s.name}>{item.name}</Text>
            {(item.isPrimary || item.id === activeCompanyId) &&
              <Text style={s.status}>{[item.isPrimary && 'Principal', item.id === activeCompanyId && 'Ativa'].filter(Boolean).join(' · ')}</Text>}
            {item.tradeName && <Text style={s.detail}>Nome fantasia: {item.tradeName}</Text>}
            {item.businessType && <Text style={s.detail}>Tipo de negócio: {businessTypes[item.businessType] ?? item.businessType}</Text>}
            {item.cnpj && <Text style={s.detail}>CNPJ: {maskCnpjInput(item.cnpj)}</Text>}
            {item.email && <Text style={s.detail}>{item.email}</Text>}
            <View style={s.actions}>
              <Action label="Editar" onPress={() => setEditing(item)} disabled={isMutating} />
              {item.id !== activeCompanyId && <Action label="Ativar" onPress={() => setActiveCompanyId(item.id)} />}
              {!item.isPrimary && <Action label="Definir como principal" disabled={isMutating} onPress={() => makePrimary(item.id)} />}
            </View>
          </View>
        )} />
      {editing !== undefined && <CompanyForm company={editing} onClose={() => setEditing(undefined)} />}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12 },
  header: { gap: 6 },
  title: { fontFamily: FontFamily.title, fontSize: 30, color: colors.primary },
  card: { padding: 16, backgroundColor: colors.surface, borderRadius: radius.lg, gap: 6 },
  name: { fontFamily: FontFamily.title, fontSize: 20, color: colors.text },
  status: { color: colors.success, fontFamily: FontFamily.bodyBold },
  detail: { color: colors.textMuted, fontFamily: FontFamily.body },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
  error: { color: colors.danger },
});
