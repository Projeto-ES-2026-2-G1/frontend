import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { colors } from '@shared/constants';
import { PrimaryButton, SegmentedControl } from '@shared/components';
import { isLoggedIn } from '../../../auth/service/auth-session';
import { useCategories } from '../../context';
import { getCategoryErrorMessage } from '../../service';
import type { CategoryContext } from '../../types';
import { getCategoryTransactionTypeLabel } from '../../validation';
import { Action, contexts, s } from './category-ui';

export function CategoryOnboardingScreenMobile() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { activeStandardKeys, standardCategories, saveInitialSelection, isLoading, isMutating, error, reloadCategories } = useCategories();
  const [draft, setDraft] = useState<string[] | null>(null);
  const [context, setContext] = useState<CategoryContext>('COMPANY');
  const [failure, setFailure] = useState('');
  if (!isLoggedIn()) return <Redirect href="/login" />;
  const selected = draft ?? activeStandardKeys;
  async function save() {
    try {
      await saveInitialSelection(selected);
      if (from === 'gestao' && router.canGoBack()) router.back();
      else router.replace(from === 'gestao' ? '/categorias' : '/dashboard');
    } catch (cause) {
      setFailure(getCategoryErrorMessage(cause));
    }
  }
  return <SafeAreaView style={s.safe}>
    <ScrollView contentContainerStyle={s.content}>
      {from === 'gestao' && <Action label="Voltar às categorias" disabled={isMutating} onPress={() => router.canGoBack() ? router.back() : router.replace('/categorias')} />}
      <Text accessibilityRole="header" style={s.title}>Escolha suas categorias</Text>
      <Text style={s.meta}>Marque as categorias que deseja ver nos lançamentos e filtros. Você pode alterar a seleção depois.</Text>
      <SegmentedControl options={contexts} value={context} onChange={setContext} />
      {isLoading && <ActivityIndicator color={colors.primary} />}
      {error && <View><Text style={s.error}>{error}</Text><Action label="Tentar novamente" onPress={reloadCategories} /></View>}
      {standardCategories.filter(item => item.context === context).map(item => {
        const key = item.standardKey!;
        const checked = selected.includes(key);
        return <Pressable key={item.id} accessibilityRole="checkbox" accessibilityState={{ checked }}
          disabled={isMutating} style={[s.card, s.row]} onPress={() => setDraft(previous => {
            const keys = previous ?? activeStandardKeys;
            return keys.includes(key) ? keys.filter(value => value !== key) : [...keys, key];
          })}>
          <Feather name={checked ? 'check-square' : 'square'} size={22} color={colors.primary} />
          <View style={s.flex}><Text style={s.name}>{item.name}</Text><Text style={s.meta}>{getCategoryTransactionTypeLabel(item.transactionType)}</Text></View>
        </Pressable>;
      })}
      {!!failure && <Text accessibilityRole="alert" style={s.error}>{failure}</Text>}
      <PrimaryButton title="Salvar seleção" disabled={isLoading || !!error} loading={isMutating} onPress={save} />
    </ScrollView>
  </SafeAreaView>;
}
