import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { colors } from '@shared/constants';
import { PrimaryButton, TextField } from '@shared/components';
import { formatCurrency } from '@shared/utils/formatters';
import { isLoggedIn } from '@features/auth/service/auth-session';
import { useCategories } from '@features/categories/context';
import { useTransactions } from '../../context';
import { getTransactionErrorMessage } from '../../service';
import type { FinancialTransaction } from '../../types';
import { formatDatePtBr, getCurrentMonthRange, getTransactionContextLabel, getTransactionTypeLabel } from '../../validation';
import { changeScope, compatibleCategories, emptyFilters, historyResult } from './history-model';
import { Chip, HistoryModal, s } from './history-controls';
import { HistoryFilterModal } from './history-filters';
import { HistoryEditor } from './history-editor';

type Dialog = { kind: 'filters' } | { kind: 'edit' | 'delete'; item: FinancialTransaction };

export function CashFlowScreenMobile() {
  const { transactions, isLoading, isMutating, error, reloadTransactions, deleteTransaction } = useTransactions();
  const { categories, error: categoryError, reloadCategories } = useCategories();
  const [filters, setFilters] = useState(emptyFilters);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [failure, setFailure] = useState('');
  const options = useMemo(() => compatibleCategories(categories, filters.context, filters.type), [categories, filters.context, filters.type]);
  const selected = options.find(item => item.id === filters.categoryId);
  const { rows, summary } = useMemo(() => historyResult(transactions, filters, selected), [transactions, filters, selected]);
  const month = getCurrentMonthRange();
  const thisMonth = month.startDate === filters.startDate && month.endDate === filters.endDate;
  const anyFilter = !!(filters.search || selected || filters.startDate || filters.endDate || filters.context !== 'ALL' || filters.type !== 'ALL');
  if (!isLoggedIn()) return <Redirect href="/login" />;

  async function confirmDeletion(item: FinancialTransaction) {
    setFailure('');
    try {
      await deleteTransaction(item);
      setDialog(null);
    } catch (cause) { setFailure(getTransactionErrorMessage(cause)); }
  }

  return <SafeAreaView style={s.safe}>
    <FlatList data={rows} keyExtractor={item => item.type + ':' + item.id} contentContainerStyle={s.content}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={<View style={s.section}>
        <View style={s.row}>
          <Pressable accessibilityRole="button" accessibilityLabel="Voltar ao painel" style={s.icon}
            onPress={() => router.canGoBack() ? router.back() : router.replace('/dashboard')}>
            <Feather name="arrow-left" size={24} color={colors.primary} />
          </Pressable>
          <Text accessibilityRole="header" style={s.title}>Extrato</Text>
        </View>
        <TextField label="Buscar por descrição" placeholder="Descrição do lançamento" value={filters.search}
          onChangeText={search => setFilters(previous => ({ ...previous, search }))} />
        <View style={s.choices}>
          <Chip label="Todos" active={!anyFilter} onPress={() => setFilters(emptyFilters)} />
          {(['PERSONAL', 'COMPANY'] as const).map(context => <Chip key={context} label={getTransactionContextLabel(context)}
            active={filters.context === context} onPress={() => setFilters(previous =>
              changeScope(previous, { context: previous.context === context ? 'ALL' : context }, categories))} />)}
          {(['INCOME', 'EXPENSE'] as const).map(type => <Chip key={type} label={type === 'INCOME' ? 'Receitas' : 'Despesas'}
            active={filters.type === type} onPress={() => setFilters(previous =>
              changeScope(previous, { type: previous.type === type ? 'ALL' : type }, categories))} />)}
          <Chip label="Este mês" active={thisMonth} onPress={() => setFilters(previous => ({
            ...previous, ...(thisMonth ? { startDate: null, endDate: null } : month),
          }))} />
          <Chip label="Categoria e período" active={!!(selected || filters.startDate || filters.endDate)} onPress={() => setDialog({ kind: 'filters' })} />
        </View>
        {selected && <Text style={s.muted}>Categoria: {selected.name}</Text>}
        {(filters.startDate || filters.endDate) && <Text style={s.muted}>
          {[filters.startDate && 'De ' + formatDatePtBr(filters.startDate), filters.endDate && 'até ' + formatDatePtBr(filters.endDate)].filter(Boolean).join(' ')}
        </Text>}
        <View style={s.summary}>
          <Text style={s.onPrimary}>Saldo do período</Text>
          <Text style={s.balance}>{formatCurrency(summary.balance)}</Text>
          <Text style={s.onPrimary}>Receitas   {formatCurrency(summary.incomeTotal)}</Text>
          <Text style={s.onPrimary}>Despesas   {formatCurrency(summary.expenseTotal)}</Text>
        </View>
        <Text style={s.name}>Lançamentos ({summary.count})</Text>
        {!!error && <View style={s.section}><Text style={s.error}>{error}</Text>
          <PrimaryButton title="Recarregar extrato" onPress={reloadTransactions} /></View>}
        {!!categoryError && <View style={s.section}><Text style={s.error}>{categoryError}</Text>
          <PrimaryButton title="Recarregar categorias" onPress={reloadCategories} /></View>}
      </View>}
      ListEmptyComponent={isLoading ? <ActivityIndicator color={colors.primary} /> :
        !error ? <Text style={s.muted}>{anyFilter ? 'Nenhum lançamento para estes filtros.' : 'Nenhum lançamento registrado.'}</Text> : null}
      renderItem={({ item }) => <View style={s.card}>
        <Text style={s.muted}>{formatDatePtBr(item.date)} · {getTransactionContextLabel(item.context)}</Text>
        <Text style={s.name}>{item.description}</Text>
        <Text style={s.muted}>{item.category}</Text>
        <Text style={[s.label, item.type === 'INCOME' ? s.income : s.expense]}>
          {getTransactionTypeLabel(item.type)} · {formatCurrency(item.amount)}
        </Text>
        <View style={s.row}>
          <Pressable accessibilityRole="button" accessibilityLabel={'Editar ' + item.description} disabled={isMutating}
            onPress={() => setDialog({ kind: 'edit', item })} style={s.chip}><Text style={s.label}>Editar</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={'Excluir ' + item.description} disabled={isMutating}
            onPress={() => { setFailure(''); setDialog({ kind: 'delete', item }); }} style={s.chip}><Text style={s.error}>Excluir</Text></Pressable>
        </View>
      </View>} />
    {dialog?.kind === 'filters' && <HistoryFilterModal value={filters} options={options} onClose={() => setDialog(null)}
      onApply={next => { setFilters(next); setDialog(null); }} />}
    {dialog?.kind === 'edit' && <HistoryEditor item={dialog.item} onClose={() => setDialog(null)} />}
    {dialog?.kind === 'delete' && <HistoryModal title="Excluir lançamento?" onClose={() => setDialog(null)} busy={isMutating}>
      <View style={s.card}><Text style={s.name}>{dialog.item.description}</Text>
        <Text style={s.muted}>{formatDatePtBr(dialog.item.date)} · {formatCurrency(dialog.item.amount)}</Text></View>
      {!!failure && <Text accessibilityRole="alert" style={s.error}>{failure}</Text>}
      <Pressable accessibilityRole="button" style={s.destructive} disabled={isMutating} onPress={() => confirmDeletion(dialog.item)}>
        <Text style={s.onPrimary}>{isMutating ? 'Excluindo…' : 'Confirmar exclusão'}</Text></Pressable>
      <Chip label="Cancelar" active={false} onPress={() => { if (!isMutating) setDialog(null); }} />
    </HistoryModal>}
  </SafeAreaView>;
}
