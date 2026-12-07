import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';
import { colors } from '@shared/constants';
import { PrimaryButton, SegmentedControl } from '@shared/components';
import { isLoggedIn } from '../../../auth/service/auth-session';
import { useCategories } from '../../context';
import { CategoryHasTransactionsError, getCategoryErrorMessage } from '../../service';
import type { Category, CategoryContext } from '../../types';
import { categoryHasLinkedTransactions, getCategoryOriginLabel, getCategoryTransactionTypeLabel } from '../../validation';
import { CategoryEditor } from './category-editor';
import { Action, contexts, s } from './category-ui';

export function CategoriesScreenMobile() {
  const { categories, deleteCategory, isLoading, isMutating, error, reloadCategories } = useCategories();
  const [context, setContext] = useState<CategoryContext>('COMPANY');
  const [editor, setEditor] = useState<{ item: Category | null } | null>(null);
  if (!isLoggedIn()) return <Redirect href="/login" />;

  function confirmDelete(item: Category) {
    if (categoryHasLinkedTransactions(item)) {
      Alert.alert('Categoria em uso', new CategoryHasTransactionsError(item.transactionsCount).message);
      return;
    }
    Alert.alert('Excluir categoria?', 'A categoria “' + item.name + '” será excluída.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: async () => {
        try { await deleteCategory(item); }
        catch (cause) { Alert.alert('Não foi possível excluir', getCategoryErrorMessage(cause)); }
      } },
    ]);
  }

  return <SafeAreaView style={s.safe}>
    <FlatList data={categories.filter(item => item.context === context)} keyExtractor={item => item.id}
      contentContainerStyle={s.content}
      ListHeaderComponent={<View style={{ gap: 12 }}>
        <Action label="Voltar ao painel" onPress={() => router.canGoBack() ? router.back() : router.replace('/dashboard')} />
        <Text accessibilityRole="header" style={s.title}>Categorias</Text>
        <SegmentedControl options={contexts} value={context} onChange={setContext} />
        <PrimaryButton title="Nova categoria" disabled={isLoading || !!error || isMutating} onPress={() => setEditor({ item: null })} />
        <Action label="Selecionar categorias padrão" onPress={() => router.push({ pathname: '/selecao-categorias', params: { from: 'gestao' } })} />
        {error && <View><Text style={s.error}>{error}</Text><Action label="Tentar novamente" onPress={reloadCategories} /></View>}
      </View>}
      ListEmptyComponent={isLoading ? <ActivityIndicator color={colors.primary} /> : !error ? <Text style={s.meta}>Nenhuma categoria neste contexto.</Text> : null}
      renderItem={({ item }) => {
        const custom = item.origin === 'CUSTOM';
        return <View style={s.card}>
          <View style={s.row}>
            <Text style={[s.name, s.flex]}>{item.name}</Text>
            <View style={[s.tag, custom && s.customTag]}><Text style={s.label}>{getCategoryOriginLabel(item.origin)}</Text></View>
          </View>
          <Text style={s.meta}>{getCategoryTransactionTypeLabel(item.transactionType)}{!item.isActive && ' · Oculta nos seletores'}</Text>
          {custom && <View style={s.row}>
            <Action label="Editar" disabled={isMutating} onPress={() => setEditor({ item })} />
            <Action label="Excluir" disabled={isMutating} danger onPress={() => confirmDelete(item)} />
          </View>}
        </View>;
      }} />
    {editor && <CategoryEditor item={editor.item} context={context} onClose={() => setEditor(null)}
      onSaved={next => { setContext(next); setEditor(null); }} />}
  </SafeAreaView>;
}
