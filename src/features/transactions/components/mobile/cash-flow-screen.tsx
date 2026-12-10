import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import {
  FeedbackBanner,
  FilterChipRow,
  MobileAppShell,
  PrimaryButton,
  QuickActionsMenu,
  SearchBar,
  type FilterChipOption,
  type QuickAction,
} from '@shared/components';
import { colors, FontFamily, radius, shadow } from '@shared/constants';
import { formatCurrency } from '@shared/utils';
import { useAccounts } from '@features/accounts/context';
import { logOut, useIsLoggedIn } from '@features/auth';
import { useCategories } from '@features/categories/context';
import { useCompanies } from '@features/companies/context';
import { useTransactions } from '../../context';
import type {
  FinancialTransaction,
  TransactionContext,
  TransactionFilterType,
  TransactionType,
} from '../../types';
import {
  filterTransactions,
  summarizeTransactions,
  validateDateRange,
} from '../../validation';
import {
  CashFlowFiltersSheetMobile,
  type CashFlowFiltersState,
} from './cash-flow-filters-sheet';
import { DeleteTransactionSheetMobile } from './delete-transaction-sheet';
import { FeedItemCardMobile } from './feed-item-card';
import { TransactionFormSheetMobile } from './transaction-form-sheet';

interface FeedbackMessage {
  variant: 'success' | 'error';
  text: string;
}

const CONTEXT_OPTIONS: readonly FilterChipOption<TransactionContext | 'ALL'>[] =
  [
    { key: 'ALL', label: 'Todos' },
    { key: 'COMPANY', label: 'Empresa' },
    { key: 'PERSONAL', label: 'Pessoal' },
  ] as const;

const TYPE_OPTIONS: readonly FilterChipOption<TransactionFilterType>[] = [
  { key: 'ALL', label: 'Todos' },
  { key: 'INCOME', label: 'Receitas' },
  { key: 'EXPENSE', label: 'Despesas' },
] as const;

const INITIAL_ADVANCED_FILTERS: CashFlowFiltersState = {
  periodPreset: 'ALL',
  startDateInput: '',
  endDateInput: '',
  categoryId: 'ALL',
  bankAccountId: null,
};

function readParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

function parseInitialTypeFilter(raw: string): TransactionFilterType {
  const upper = raw.toUpperCase();
  if (upper === 'INCOME' || upper === 'EXPENSE') {
    return upper;
  }
  return 'ALL';
}

/**
 * Tela Mobile de fluxo de caixa e histórico completo (`/fluxo-de-caixa`, entrega F5.6).
 * Rota protegida: sem sessão autenticada, redireciona para `/login`.
 */
export function CashFlowScreenMobile() {
  const authenticated = useIsLoggedIn();
  const params = useLocalSearchParams<{
    type?: string;
    q?: string;
  }>();

  const initialQueryParam = readParam(params.q);
  const initialTypeParam = readParam(params.type);

  const { activeCompany } = useCompanies();
  const { accounts } = useAccounts();
  const { categories } = useCategories();
  const {
    transactions,
    isLoading,
    error,
    reloadTransactions,
    deleteTransaction,
  } = useTransactions();

  const [searchQuery, setSearchQuery] = useState(initialQueryParam);
  const [contextFilter, setContextFilter] = useState<
    TransactionContext | 'ALL'
  >('ALL');
  const [typeFilter, setTypeFilter] = useState<TransactionFilterType>(() =>
    parseInitialTypeFilter(initialTypeParam)
  );
  const [advancedFilters, setAdvancedFilters] = useState<CashFlowFiltersState>(
    INITIAL_ADVANCED_FILTERS
  );

  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [txFormVisible, setTxFormVisible] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('EXPENSE');
  const [editingTx, setEditingTx] = useState<FinancialTransaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<FinancialTransaction | null>(
    null
  );
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);

  const accountNameMap = useMemo(
    () => new Map(accounts.map((acc) => [acc.id, acc.name])),
    [accounts]
  );

  const selectedCategoryName = useMemo(() => {
    if (advancedFilters.categoryId === 'ALL') return null;
    return (
      categories.find((cat) => cat.id === advancedFilters.categoryId)?.name ??
      null
    );
  }, [advancedFilters.categoryId, categories]);

  const dateValidation = useMemo(
    () =>
      validateDateRange(
        advancedFilters.startDateInput,
        advancedFilters.endDateInput
      ),
    [advancedFilters.endDateInput, advancedFilters.startDateInput]
  );

  const filteredTransactions = useMemo(
    () =>
      filterTransactions(
        transactions,
        {
          searchQuery,
          startDate: dateValidation.error ? null : dateValidation.startDate,
          endDate: dateValidation.error ? null : dateValidation.endDate,
          context: contextFilter,
          type: typeFilter === 'ALL' ? 'ALL' : typeFilter,
          category: advancedFilters.categoryId,
          bankAccountId: advancedFilters.bankAccountId,
        },
        {
          accountNameMap,
          selectedCategoryName,
        }
      ),
    [
      accountNameMap,
      advancedFilters.bankAccountId,
      advancedFilters.categoryId,
      contextFilter,
      dateValidation.endDate,
      dateValidation.error,
      dateValidation.startDate,
      searchQuery,
      selectedCategoryName,
      transactions,
      typeFilter,
    ]
  );

  const summary = useMemo(
    () => summarizeTransactions(filteredTransactions),
    [filteredTransactions]
  );

  if (!authenticated) {
    return <Redirect href="/login" />;
  }

  const advancedFilterCount =
    (advancedFilters.periodPreset !== 'ALL' ? 1 : 0) +
    (advancedFilters.categoryId !== 'ALL' ? 1 : 0) +
    (advancedFilters.bankAccountId ? 1 : 0);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    contextFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    advancedFilterCount > 0;

  const hasAnyRecords = transactions.length > 0;
  const isInitialLoading = isLoading && !hasAnyRecords;

  const defaultModalContext: TransactionContext =
    contextFilter === 'PERSONAL' ? 'PERSONAL' : 'COMPANY';

  function handleQuickAction(action: QuickAction) {
    setQuickMenuOpen(false);
    setEditingTx(null);
    setTxDefaultType(action === 'receita' ? 'INCOME' : 'EXPENSE');
    setTxFormVisible(true);
  }

  function handleOpenEditTx(tx: FinancialTransaction) {
    setEditingTx(tx);
    setTxDefaultType(tx.type);
    setTxFormVisible(true);
  }

  function handleResetAllFilters() {
    setSearchQuery('');
    setContextFilter('ALL');
    setTypeFilter('ALL');
    setAdvancedFilters(INITIAL_ADVANCED_FILTERS);
    if (initialQueryParam || initialTypeParam) {
      router.replace('/fluxo-de-caixa');
    }
  }

  async function handleConfirmDeleteTx(tx: FinancialTransaction) {
    await deleteTransaction(tx);
    setFeedback({
      variant: 'success',
      text: `Lançamento "${tx.description}" excluído com sucesso.`,
    });
  }

  const listHeader = (
    <View style={styles.headerBlock}>
      {feedback ? (
        <FeedbackBanner
          variant={feedback.variant}
          message={feedback.text}
          onDismiss={() => setFeedback(null)}
          style={styles.mx}
        />
      ) : null}

      {error ? (
        <FeedbackBanner
          variant="error"
          title="Não foi possível carregar o histórico"
          message={error}
          actionLabel="Tentar novamente"
          onAction={() => {
            void reloadTransactions();
          }}
          style={styles.mx}
        />
      ) : null}

      {/* Resumo do recorte */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.summaryRow}
      >
        <View style={[styles.summaryCard, styles.summaryCardDark]}>
          <Text style={styles.summaryLabelLight}>Saldo do recorte</Text>
          <Text
            style={styles.summaryValueLight}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatCurrency(summary.balance)}
          </Text>
          <Text style={styles.summaryNoteLight}>
            {summary.count}{' '}
            {summary.count === 1 ? 'lançamento' : 'lançamentos'}
          </Text>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Receitas no recorte</Text>
          <Text
            style={[styles.summaryValue, { color: colors.success }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatCurrency(summary.incomeTotal)}
          </Text>
          <Text style={styles.summaryNote}>Entradas filtradas</Text>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Despesas no recorte</Text>
          <Text
            style={[styles.summaryValue, { color: colors.danger }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatCurrency(summary.expenseTotal)}
          </Text>
          <Text style={styles.summaryNote}>Saídas filtradas</Text>
        </View>
      </ScrollView>

      {/* Busca e filtros rápidos */}
      <View style={styles.filtersBlock}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Buscar descrição, categoria, conta ou pagamento"
          style={styles.mx}
        />

        <FilterChipRow
          options={CONTEXT_OPTIONS}
          value={contextFilter}
          onChange={setContextFilter}
          contentContainerStyle={styles.chipRowContent}
        />

        <FilterChipRow
          options={TYPE_OPTIONS}
          value={typeFilter}
          onChange={setTypeFilter}
          contentContainerStyle={styles.chipRowContent}
        />

        <View style={[styles.toolbarRow, styles.mx]}>
          <Text style={styles.counter}>
            {filteredTransactions.length}{' '}
            {filteredTransactions.length === 1 ? 'registro' : 'registros'}
          </Text>

          <View style={styles.toolbarActions}>
            {hasActiveFilters ? (
              <TouchableOpacity
                onPress={handleResetAllFilters}
                accessibilityRole="button"
              >
                <Text style={styles.clearLink}>Limpar</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={[
                styles.filterButton,
                advancedFilterCount > 0 && styles.filterButtonActive,
              ]}
              onPress={() => setFiltersOpen(true)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Abrir filtros avançados"
            >
              <Feather
                name="sliders"
                size={14}
                color={
                  advancedFilterCount > 0 ? colors.surface : colors.primary
                }
              />
              <Text
                style={[
                  styles.filterButtonText,
                  advancedFilterCount > 0 && styles.filterButtonTextActive,
                ]}
              >
                Filtros
                {advancedFilterCount > 0 ? ` (${advancedFilterCount})` : ''}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );

  const listEmpty = isInitialLoading ? (
    <View style={[styles.stateCard, styles.mx]}>
      <ActivityIndicator size="small" color={colors.primary} />
      <Text style={styles.stateSubtitle}>Carregando movimentações...</Text>
    </View>
  ) : !hasAnyRecords ? (
    <View style={[styles.stateCard, styles.mx]}>
      <View style={styles.stateIcon}>
        <Feather name="clock" size={24} color={colors.primary} />
      </View>
      <Text style={styles.stateTitle}>Nenhuma movimentação registrada ainda</Text>
      <Text style={styles.stateSubtitle}>
        Registre uma receita ou despesa para acompanhar seu fluxo de caixa.
      </Text>
      <PrimaryButton
        title="Novo lançamento"
        icon="plus"
        onPress={() => setQuickMenuOpen(true)}
        style={styles.stateCta}
      />
    </View>
  ) : (
    <View style={[styles.stateCard, styles.mx]}>
      <View style={styles.stateIcon}>
        <Feather name="search" size={22} color={colors.primary} />
      </View>
      <Text style={styles.stateTitle}>Nenhuma movimentação encontrada</Text>
      <Text style={styles.stateSubtitle}>
        Ajuste os filtros ou o termo de busca para visualizar outros registros.
      </Text>
      <PrimaryButton
        title="Limpar filtros"
        variant="outline"
        size="sm"
        onPress={handleResetAllFilters}
      />
    </View>
  );

  return (
    <MobileAppShell
      activeDrawerKey="fluxo-de-caixa"
      activeTab="mov"
      title="Fluxo de caixa"
      subtitle="Receitas e despesas"
      activeCompanyName={activeCompany?.name}
      headerRight={
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setQuickMenuOpen(true)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Novo lançamento"
        >
          <Feather name="plus" size={20} color={colors.surface} />
        </TouchableOpacity>
      }
      onLogout={() => {
        logOut();
        router.replace('/login');
      }}
    >
      <FlatList
        data={filteredTransactions}
        keyExtractor={(item) => `${item.type}-${item.id}`}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <View style={styles.mx}>
            <FeedItemCardMobile
              transaction={item}
              accountNameMap={accountNameMap}
              onEditTransaction={handleOpenEditTx}
              onDeleteTransaction={setDeletingTx}
            />
          </View>
        )}
      />

      <QuickActionsMenu
        visible={quickMenuOpen}
        onClose={() => setQuickMenuOpen(false)}
        onSelect={handleQuickAction}
      />

      <TransactionFormSheetMobile
        visible={txFormVisible}
        transaction={editingTx}
        defaultType={txDefaultType}
        defaultContext={defaultModalContext}
        defaultBankAccountId={advancedFilters.bankAccountId}
        onClose={() => {
          setTxFormVisible(false);
          setEditingTx(null);
        }}
        onSaved={(saved, wasEditing) =>
          setFeedback({
            variant: 'success',
            text: wasEditing
              ? `Lançamento "${saved.description}" atualizado com sucesso.`
              : `Lançamento "${saved.description}" registrado com sucesso.`,
          })
        }
      />

      <DeleteTransactionSheetMobile
        visible={Boolean(deletingTx)}
        transaction={deletingTx}
        accountName={
          deletingTx ? accountNameMap.get(deletingTx.bankAccountId) : null
        }
        onClose={() => setDeletingTx(null)}
        onConfirm={handleConfirmDeleteTx}
      />

      <CashFlowFiltersSheetMobile
        visible={filtersOpen}
        contextFilter={contextFilter}
        typeFilter={typeFilter}
        filters={advancedFilters}
        onClose={() => setFiltersOpen(false)}
        onApply={setAdvancedFilters}
        onResetAll={handleResetAllFilters}
      />
    </MobileAppShell>
  );
}

export default CashFlowScreenMobile;

const styles = StyleSheet.create({
  mx: {
    marginHorizontal: 20,
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  listContent: {
    paddingTop: 4,
    paddingBottom: 28,
  },
  headerBlock: {
    gap: 14,
    marginBottom: 14,
  },
  summaryRow: {
    paddingHorizontal: 20,
    gap: 12,
  },
  summaryCard: {
    width: 184,
    minHeight: 106,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 16,
    justifyContent: 'space-between',
    ...shadow,
  },
  summaryCardDark: {
    backgroundColor: colors.primary,
  },
  summaryLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 11,
    color: colors.textMuted,
  },
  summaryLabelLight: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  summaryValue: {
    fontFamily: FontFamily.title,
    fontSize: 19,
    marginVertical: 4,
  },
  summaryValueLight: {
    fontFamily: FontFamily.title,
    fontSize: 20,
    color: colors.surface,
    marginVertical: 4,
  },
  summaryNote: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    color: colors.textMuted,
  },
  summaryNoteLight: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  filtersBlock: {
    gap: 10,
  },
  chipRowContent: {
    paddingHorizontal: 20,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  counter: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.textMuted,
  },
  toolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  clearLink: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.danger,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterButtonActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  filterButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.primary,
  },
  filterButtonTextActive: {
    color: colors.surface,
  },
  separator: {
    height: 12,
  },
  stateCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    ...shadow,
  },
  stateIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: {
    fontFamily: FontFamily.title,
    fontSize: 17,
    color: colors.primary,
    textAlign: 'center',
  },
  stateSubtitle: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
    textAlign: 'center',
  },
  stateCta: {
    marginTop: 6,
    alignSelf: 'stretch',
  },
});
