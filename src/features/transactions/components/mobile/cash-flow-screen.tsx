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
  AccountTransfer,
  FinancialTransaction,
  TransactionContext,
  TransactionFilterType,
  TransactionType,
} from '../../types';
import {
  filterTransactions,
  getTransferDirectionLabel,
  getTransferKindLabel,
  summarizeTransactions,
  validateDateRange,
} from '../../validation';
import {
  CashFlowFiltersSheetMobile,
  type CashFlowFiltersState,
} from './cash-flow-filters-sheet';
import { DeleteTransactionSheetMobile } from './delete-transaction-sheet';
import { DeleteTransferSheetMobile } from './delete-transfer-sheet';
import {
  FeedItemCardMobile,
  type CashFlowFeedEntry,
} from './feed-item-card';
import { TransactionFormSheetMobile } from './transaction-form-sheet';
import { TransferFormSheetMobile } from './transfer-form-sheet';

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
  { key: 'TRANSFER', label: 'Transferências' },
] as const;

const INITIAL_ADVANCED_FILTERS: CashFlowFiltersState = {
  periodPreset: 'ALL',
  startDateInput: '',
  endDateInput: '',
  categoryId: 'ALL',
  bankAccountId: null,
  companyId: null,
};

function readParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

function parseInitialTypeFilter(raw: string): TransactionFilterType {
  const upper = raw.toUpperCase();
  if (upper === 'INCOME' || upper === 'EXPENSE' || upper === 'TRANSFER') {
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
    action?: string;
  }>();

  const initialAction = readParam(params.action);
  const initialQueryParam = readParam(params.q);
  const initialTypeParam = readParam(params.type);

  const { companies, activeCompany } = useCompanies();
  const { accounts } = useAccounts();
  const { categories } = useCategories();
  const {
    transactions,
    transfers,
    isLoading,
    isLoadingTransfers,
    error,
    reloadTransactions,
    deleteTransaction,
    deleteTransfer,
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
  const [transferSheetOpen, setTransferSheetOpen] = useState(
    initialAction === 'new-transfer'
  );
  const [deletingTx, setDeletingTx] = useState<FinancialTransaction | null>(
    null
  );
  const [deletingTransfer, setDeletingTransfer] =
    useState<AccountTransfer | null>(null);
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);

  const accountNameMap = useMemo(
    () => new Map(accounts.map((acc) => [acc.id, acc.name])),
    [accounts]
  );

  const accountCompanyMap = useMemo(
    () => new Map(accounts.map((acc) => [acc.id, acc.companyId])),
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

  const effectiveCompanyId =
    contextFilter === 'PERSONAL' ? null : advancedFilters.companyId;

  const filteredTransactions = useMemo(() => {
    if (typeFilter === 'TRANSFER') return [];

    return filterTransactions(
      transactions,
      {
        searchQuery,
        startDate: dateValidation.error ? null : dateValidation.startDate,
        endDate: dateValidation.error ? null : dateValidation.endDate,
        context: contextFilter,
        type: typeFilter === 'ALL' ? 'ALL' : typeFilter,
        category: advancedFilters.categoryId,
        bankAccountId: advancedFilters.bankAccountId,
        companyId: effectiveCompanyId,
      },
      {
        accountCompanyMap,
        accountNameMap,
        selectedCategoryName,
      }
    );
  }, [
    accountCompanyMap,
    accountNameMap,
    advancedFilters.bankAccountId,
    advancedFilters.categoryId,
    contextFilter,
    dateValidation.endDate,
    dateValidation.error,
    dateValidation.startDate,
    effectiveCompanyId,
    searchQuery,
    selectedCategoryName,
    transactions,
    typeFilter,
  ]);

  const filteredTransfers = useMemo(() => {
    if (typeFilter === 'INCOME' || typeFilter === 'EXPENSE') return [];
    if (advancedFilters.categoryId !== 'ALL') return [];

    const normalizedQuery = searchQuery.trim().toLowerCase();

    return transfers.filter((transfer) => {
      if (
        !dateValidation.error &&
        dateValidation.startDate &&
        transfer.date < dateValidation.startDate
      ) {
        return false;
      }
      if (
        !dateValidation.error &&
        dateValidation.endDate &&
        transfer.date > dateValidation.endDate
      ) {
        return false;
      }

      if (
        contextFilter !== 'ALL' &&
        transfer.sourceContext !== contextFilter &&
        transfer.destinationContext !== contextFilter
      ) {
        return false;
      }

      if (
        advancedFilters.bankAccountId &&
        transfer.sourceAccountId !== advancedFilters.bankAccountId &&
        transfer.destinationAccountId !== advancedFilters.bankAccountId
      ) {
        return false;
      }

      if (effectiveCompanyId) {
        const sourceCompany = accountCompanyMap.get(transfer.sourceAccountId);
        const destCompany = accountCompanyMap.get(
          transfer.destinationAccountId
        );
        const matchesSource =
          sourceCompany === effectiveCompanyId || sourceCompany === null;
        const matchesDest =
          destCompany === effectiveCompanyId || destCompany === null;
        if (!matchesSource && !matchesDest) {
          return false;
        }
      }

      if (normalizedQuery) {
        const sourceName = accountNameMap.get(transfer.sourceAccountId) ?? '';
        const destName =
          accountNameMap.get(transfer.destinationAccountId) ?? '';
        const searchable = [
          transfer.description ?? '',
          getTransferDirectionLabel(transfer.direction),
          getTransferKindLabel(transfer.direction),
          'transferência retirada aporte',
          sourceName,
          destName,
        ]
          .join(' ')
          .toLowerCase();

        if (!searchable.includes(normalizedQuery)) {
          return false;
        }
      }

      return true;
    });
  }, [
    accountCompanyMap,
    accountNameMap,
    advancedFilters.bankAccountId,
    advancedFilters.categoryId,
    contextFilter,
    dateValidation.endDate,
    dateValidation.error,
    dateValidation.startDate,
    effectiveCompanyId,
    searchQuery,
    transfers,
    typeFilter,
  ]);

  const feedEntries = useMemo<CashFlowFeedEntry[]>(() => {
    const merged: CashFlowFeedEntry[] = [
      ...filteredTransactions.map((item) => ({
        kind: 'TRANSACTION' as const,
        item,
        sortTimestamp: item.updatedAt ?? item.createdAt ?? '',
      })),
      ...filteredTransfers.map((item) => ({
        kind: 'TRANSFER' as const,
        item,
        sortTimestamp: item.updatedAt ?? item.createdAt ?? '',
      })),
    ];

    return merged.sort((a, b) => {
      const dateCmp = b.item.date.localeCompare(a.item.date);
      if (dateCmp !== 0) return dateCmp;
      return b.sortTimestamp.localeCompare(a.sortTimestamp);
    });
  }, [filteredTransactions, filteredTransfers]);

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
    (advancedFilters.bankAccountId ? 1 : 0) +
    (effectiveCompanyId ? 1 : 0);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    contextFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    advancedFilterCount > 0;

  const hasAnyRecords = transactions.length > 0 || transfers.length > 0;
  const isInitialLoading =
    (isLoading || isLoadingTransfers) && !hasAnyRecords;

  const defaultModalContext: TransactionContext =
    contextFilter === 'PERSONAL' ? 'PERSONAL' : 'COMPANY';

  const defaultTransferDirection =
    contextFilter === 'PERSONAL'
      ? 'PERSONAL_TO_COMPANY'
      : 'COMPANY_TO_PERSONAL';

  function handleQuickAction(action: QuickAction) {
    setQuickMenuOpen(false);
    if (action === 'transferencia') {
      setTransferSheetOpen(true);
      return;
    }
    setEditingTx(null);
    setTxDefaultType(action === 'receita' ? 'INCOME' : 'EXPENSE');
    setTxFormVisible(true);
  }

  function handleOpenEditTx(tx: FinancialTransaction) {
    setEditingTx(tx);
    setTxDefaultType(tx.type);
    setTxFormVisible(true);
  }

  function handleCloseTransferSheet() {
    setTransferSheetOpen(false);
    if (initialAction === 'new-transfer') {
      router.replace('/fluxo-de-caixa');
    }
  }

  function handleResetAllFilters() {
    setSearchQuery('');
    setContextFilter('ALL');
    setTypeFilter('ALL');
    setAdvancedFilters(INITIAL_ADVANCED_FILTERS);
    if (initialAction || initialQueryParam || initialTypeParam) {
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

  async function handleConfirmDeleteTransfer(transfer: AccountTransfer) {
    await deleteTransfer(transfer);
    setFeedback({
      variant: 'success',
      text: 'Transferência excluída com sucesso.',
    });
  }

  const countSuffix =
    filteredTransfers.length > 0
      ? ` · ${filteredTransfers.length} ${
          filteredTransfers.length === 1 ? 'transferência' : 'transferências'
        }`
      : '';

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
            {countSuffix}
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
            {feedEntries.length}{' '}
            {feedEntries.length === 1 ? 'registro' : 'registros'}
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
        Registre uma receita, despesa ou transferência para acompanhar seu fluxo
        de caixa.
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
      subtitle="Receitas, despesas e transferências"
      activeCompanyName={activeCompany?.name}
      headerRight={
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setQuickMenuOpen(true)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Novo lançamento ou transferência"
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
        data={feedEntries}
        keyExtractor={(entry) => `${entry.kind}-${entry.item.id}`}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <View style={styles.mx}>
            <FeedItemCardMobile
              entry={item}
              accountNameMap={accountNameMap}
              onEditTransaction={handleOpenEditTx}
              onDeleteTransaction={setDeletingTx}
              onDeleteTransfer={setDeletingTransfer}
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

      <TransferFormSheetMobile
        visible={transferSheetOpen}
        defaultDirection={defaultTransferDirection}
        onClose={handleCloseTransferSheet}
        onSaved={() =>
          setFeedback({
            variant: 'success',
            text: 'Transferência registrada com sucesso.',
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

      <DeleteTransferSheetMobile
        visible={Boolean(deletingTransfer)}
        transfer={deletingTransfer}
        sourceAccountName={
          deletingTransfer
            ? accountNameMap.get(deletingTransfer.sourceAccountId) ??
              'Conta origem'
            : ''
        }
        destinationAccountName={
          deletingTransfer
            ? accountNameMap.get(deletingTransfer.destinationAccountId) ??
              'Conta destino'
            : ''
        }
        onClose={() => setDeletingTransfer(null)}
        onConfirm={handleConfirmDeleteTransfer}
      />

      <CashFlowFiltersSheetMobile
        visible={filtersOpen}
        contextFilter={contextFilter}
        typeFilter={typeFilter}
        companies={companies}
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
