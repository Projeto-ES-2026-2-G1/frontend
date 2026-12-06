import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { BrandColors, FontFamily, formatCurrency } from '@shared';
import { useResponsive } from '@shared/hooks';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AccountFilter } from '@features/accounts/components/web/account-filter';
import { useAccounts } from '@features/accounts/context';
import { isLoggedIn } from '@features/auth';
import { CategoryFilter } from '@features/categories/components/web/category-filter';
import {
  BuildingIcon,
  CheckIcon,
  CloseIcon,
  EditIcon,
  TrashIcon,
} from '@features/categories/components/web/icons';
import { useCategories } from '@features/categories/context';
import type {
  CategoryContext,
  CategoryTransactionType,
} from '@features/categories/types';
import { ActiveCompanySelector } from '@features/companies/components/web/active-company-selector';
import { useCompanies } from '@features/companies/context';
import { DashboardSidebar } from '@features/dashboard/components/web/dashboard-sidebar';
import {
  MinusIcon,
  PlusIcon,
  TransferIcon,
} from '@features/dashboard/components/web/icons';
import { useTransactions } from '../../context';
import type {
  AccountTransfer,
  FinancialTransaction,
  TransactionContext,
  TransactionFilterType,
  TransactionPayload,
  TransactionType,
  TransferPayload,
} from '../../types';
import {
  filterTransactions,
  formatDateInputMask,
  formatDatePtBr,
  getCurrentMonthRange,
  getLastDaysRange,
  getPreviousMonthRange,
  getTransactionContextLabel,
  getTransactionTypeLabel,
  getTransferDirectionLabel,
  getTransferKindLabel,
  summarizeTransactions,
  validateDateRange,
} from '../../validation';
import { DeleteTransactionModal } from './delete-transaction-modal';
import { DeleteTransferModal } from './delete-transfer-modal';
import { TransactionFormModal } from './transaction-form-modal';
import { TransferFormModal } from './transfer-form-modal';

interface FeedbackMessage {
  type: 'success' | 'error';
  text: string;
}

type PeriodPreset =
  | 'ALL'
  | 'THIS_MONTH'
  | 'LAST_30_DAYS'
  | 'PREV_MONTH'
  | 'CUSTOM';

type CashFlowFeedEntry =
  | {
      kind: 'TRANSACTION';
      sortDate: string;
      sortStamp: string;
      item: FinancialTransaction;
    }
  | {
      kind: 'TRANSFER';
      sortDate: string;
      sortStamp: string;
      item: AccountTransfer;
    };

function parseParamType(
  rawType: string | string[] | undefined
): TransactionFilterType {
  const value = Array.isArray(rawType) ? rawType[0] : rawType;
  const upper = value?.trim().toUpperCase();
  if (upper === 'INCOME' || upper === 'EXPENSE' || upper === 'TRANSFER') {
    return upper;
  }
  return 'ALL';
}

function parseParamString(rawValue: string | string[] | undefined): string {
  const value = Array.isArray(rawValue) ? rawValue[0] : rawValue;
  return value ?? '';
}

/**
 * Tela Web de histórico completo e fluxo de caixa com busca, filtros combinados,
 * transferências entre contas, edição e exclusão (`F5.5` / `#56` e `F5.3` / `#54`).
 */
export function CashFlowScreen() {
  const { isMenuInline } = useResponsive();
  const params = useLocalSearchParams<{
    type?: string;
    q?: string;
    action?: string;
  }>();
  const { companies } = useCompanies();
  const { accounts } = useAccounts();
  const { categories } = useCategories();
  const {
    transactions,
    transfers,
    isLoading,
    isLoadingTransfers,
    error,
    reloadTransactions,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    createTransfer,
    deleteTransfer,
  } = useTransactions();

  const paramTypeKey = parseParamString(params.type);
  const paramSearchKey = parseParamString(params.q);
  const paramActionKey = parseParamString(params.action);

  const [typeOverride, setTypeOverride] = useState<{
    forParam: string;
    value: TransactionFilterType;
  } | null>(null);
  const [searchOverride, setSearchOverride] = useState<{
    forParam: string;
    value: string;
  } | null>(null);
  const [dismissedActionKey, setDismissedActionKey] = useState<string | null>(
    null
  );

  const [contextFilter, setContextFilter] = useState<'ALL' | TransactionContext>(
    'ALL'
  );
  const [categoryFilterId, setCategoryFilterId] = useState<string>('ALL');
  const [accountFilterId, setAccountFilterId] = useState<string | null>(null);
  const [companyFilterId, setCompanyFilterId] = useState<string | null>(null);
  const [companyPickerOpen, setCompanyPickerOpen] = useState(false);

  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('ALL');
  const [startDateInput, setStartDateInput] = useState('');
  const [endDateInput, setEndDateInput] = useState('');

  const [formModalVisible, setFormModalVisible] = useState(false);
  const [transferModalVisible, setTransferModalVisible] = useState(false);
  const [modalDefaultType, setModalDefaultType] =
    useState<TransactionType>('EXPENSE');
  const [editingTransaction, setEditingTransaction] =
    useState<FinancialTransaction | null>(null);
  const [deletingTransaction, setDeletingTransaction] =
    useState<FinancialTransaction | null>(null);
  const [deletingTransfer, setDeletingTransfer] =
    useState<AccountTransfer | null>(null);
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);

  const typeFilter: TransactionFilterType =
    typeOverride && typeOverride.forParam === paramTypeKey
      ? typeOverride.value
      : parseParamType(params.type);

  const searchQuery: string =
    searchOverride && searchOverride.forParam === paramSearchKey
      ? searchOverride.value
      : paramSearchKey;

  const effectiveTransferModalOpen =
    transferModalVisible ||
    (paramActionKey === 'new-transfer' && dismissedActionKey !== paramActionKey);

  const accountNameMap = useMemo(
    () => new Map(accounts.map((acc) => [acc.id, acc.name])),
    [accounts]
  );

  const accountCompanyMap = useMemo(
    () => new Map(accounts.map((acc) => [acc.id, acc.companyId])),
    [accounts]
  );

  const categoryFilterContext: CategoryContext | 'ALL' =
    contextFilter === 'ALL' ? 'ALL' : contextFilter;
  const categoryFilterTransactionType: CategoryTransactionType | 'ALL' =
    typeFilter === 'INCOME' || typeFilter === 'EXPENSE' ? typeFilter : 'ALL';

  const selectedCategoryObject = useMemo(() => {
    if (categoryFilterId === 'ALL') return null;
    const found = categories.find((cat) => cat.id === categoryFilterId) ?? null;
    if (!found) return null;
    if (contextFilter !== 'ALL' && found.context !== contextFilter) return null;
    if (
      (typeFilter === 'INCOME' || typeFilter === 'EXPENSE') &&
      found.transactionType !== typeFilter
    ) {
      return null;
    }
    return found;
  }, [categories, categoryFilterId, contextFilter, typeFilter]);

  const effectiveAccountId = useMemo(() => {
    if (!accountFilterId) return null;
    const found = accounts.find((acc) => acc.id === accountFilterId);
    if (!found) return null;
    if (contextFilter !== 'ALL' && found.context !== contextFilter) return null;
    if (
      companyFilterId &&
      found.context === 'COMPANY' &&
      found.companyId !== null &&
      found.companyId !== companyFilterId
    ) {
      return null;
    }
    return found.id;
  }, [accountFilterId, accounts, companyFilterId, contextFilter]);

  const effectiveCompanyId = contextFilter === 'PERSONAL' ? null : companyFilterId;

  const dateValidation = useMemo(
    () => validateDateRange(startDateInput, endDateInput),
    [startDateInput, endDateInput]
  );

  const filteredTransactions = useMemo(() => {
    if (typeFilter === 'TRANSFER') {
      return [];
    }

    return filterTransactions(
      transactions,
      {
        searchQuery,
        startDate: dateValidation.error ? null : dateValidation.startDate,
        endDate: dateValidation.error ? null : dateValidation.endDate,
        context: contextFilter,
        type: typeFilter === 'INCOME' || typeFilter === 'EXPENSE' ? typeFilter : 'ALL',
        category: selectedCategoryObject ? selectedCategoryObject.name : 'ALL',
        bankAccountId: effectiveAccountId,
        companyId: effectiveCompanyId,
      },
      {
        accountCompanyMap,
        accountNameMap,
        selectedCategoryName: selectedCategoryObject?.name ?? null,
      }
    );
  }, [
    accountCompanyMap,
    accountNameMap,
    contextFilter,
    dateValidation.endDate,
    dateValidation.error,
    dateValidation.startDate,
    effectiveAccountId,
    effectiveCompanyId,
    searchQuery,
    selectedCategoryObject,
    transactions,
    typeFilter,
  ]);

  const filteredTransfers = useMemo(() => {
    if (typeFilter === 'INCOME' || typeFilter === 'EXPENSE') {
      return [];
    }
    if (selectedCategoryObject !== null) {
      return [];
    }

    const query = searchQuery.trim().toLowerCase();
    const startDate = dateValidation.error ? null : dateValidation.startDate;
    const endDate = dateValidation.error ? null : dateValidation.endDate;

    return transfers.filter((transfer) => {
      if (startDate && transfer.date < startDate) return false;
      if (endDate && transfer.date > endDate) return false;

      if (
        contextFilter === 'COMPANY' &&
        transfer.sourceContext !== 'COMPANY' &&
        transfer.destinationContext !== 'COMPANY'
      ) {
        return false;
      }
      if (
        contextFilter === 'PERSONAL' &&
        transfer.sourceContext !== 'PERSONAL' &&
        transfer.destinationContext !== 'PERSONAL'
      ) {
        return false;
      }

      if (
        effectiveAccountId &&
        transfer.sourceAccountId !== effectiveAccountId &&
        transfer.destinationAccountId !== effectiveAccountId
      ) {
        return false;
      }

      if (effectiveCompanyId) {
        const companyAccountId =
          transfer.sourceContext === 'COMPANY'
            ? transfer.sourceAccountId
            : transfer.destinationAccountId;
        const mappedCompany = accountCompanyMap.get(companyAccountId);
        if (
          mappedCompany !== undefined &&
          mappedCompany !== null &&
          mappedCompany !== effectiveCompanyId
        ) {
          return false;
        }
      }

      if (query) {
        const sourceName = accountNameMap.get(transfer.sourceAccountId) ?? '';
        const destName = accountNameMap.get(transfer.destinationAccountId) ?? '';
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

        if (!searchable.includes(query)) {
          return false;
        }
      }

      return true;
    });
  }, [
    accountCompanyMap,
    accountNameMap,
    contextFilter,
    dateValidation.endDate,
    dateValidation.error,
    dateValidation.startDate,
    effectiveAccountId,
    effectiveCompanyId,
    searchQuery,
    selectedCategoryObject,
    transfers,
    typeFilter,
  ]);

  const feedEntries = useMemo<CashFlowFeedEntry[]>(() => {
    const entries: CashFlowFeedEntry[] = [
      ...filteredTransactions.map((item) => ({
        kind: 'TRANSACTION' as const,
        sortDate: item.date,
        sortStamp: item.updatedAt ?? item.createdAt ?? '',
        item,
      })),
      ...filteredTransfers.map((item) => ({
        kind: 'TRANSFER' as const,
        sortDate: item.date,
        sortStamp: item.updatedAt ?? item.createdAt ?? '',
        item,
      })),
    ];

    return entries.sort((a, b) => {
      const byDate = b.sortDate.localeCompare(a.sortDate);
      if (byDate !== 0) return byDate;
      return b.sortStamp.localeCompare(a.sortStamp);
    });
  }, [filteredTransactions, filteredTransfers]);

  const summary = useMemo(
    () => summarizeTransactions(filteredTransactions),
    [filteredTransactions]
  );

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    contextFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    Boolean(selectedCategoryObject) ||
    Boolean(effectiveAccountId) ||
    Boolean(effectiveCompanyId) ||
    Boolean(startDateInput.trim()) ||
    Boolean(endDateInput.trim());

  if (!isLoggedIn()) {
    return <Redirect href="/login" />;
  }

  function handleSelectTypeFilter(nextType: TransactionFilterType) {
    setTypeOverride({ forParam: paramTypeKey, value: nextType });
  }

  function handleSearchChange(value: string) {
    setSearchOverride({ forParam: paramSearchKey, value });
  }

  function handleApplyPreset(preset: PeriodPreset) {
    setPeriodPreset(preset);
    if (preset === 'ALL') {
      setStartDateInput('');
      setEndDateInput('');
      return;
    }

    const range =
      preset === 'THIS_MONTH'
        ? getCurrentMonthRange()
        : preset === 'LAST_30_DAYS'
          ? getLastDaysRange(30)
          : getPreviousMonthRange();

    setStartDateInput(formatDatePtBr(range.startDate));
    setEndDateInput(formatDatePtBr(range.endDate));
  }

  function handleResetFilters() {
    setSearchOverride({ forParam: paramSearchKey, value: '' });
    setTypeOverride({ forParam: paramTypeKey, value: 'ALL' });
    setContextFilter('ALL');
    setCategoryFilterId('ALL');
    setAccountFilterId(null);
    setCompanyFilterId(null);
    setPeriodPreset('ALL');
    setStartDateInput('');
    setEndDateInput('');

    if (paramTypeKey || paramSearchKey) {
      router.replace('/fluxo-de-caixa');
    }
  }

  function openCreateModal(defaultType: TransactionType) {
    setEditingTransaction(null);
    setModalDefaultType(defaultType);
    setFormModalVisible(true);
    setFeedback(null);
  }

  function openEditModal(item: FinancialTransaction) {
    setEditingTransaction(item);
    setModalDefaultType(item.type);
    setFormModalVisible(true);
    setFeedback(null);
  }

  function openCreateTransferModal() {
    setTransferModalVisible(true);
    setFeedback(null);
  }

  function closeTransferModal() {
    setTransferModalVisible(false);
    if (paramActionKey === 'new-transfer') {
      setDismissedActionKey(paramActionKey);
      router.replace('/fluxo-de-caixa');
    }
  }

  async function handleFormSubmit(
    payload: TransactionPayload,
    existing?: FinancialTransaction | null
  ) {
    if (existing) {
      const updated = await updateTransaction(existing, payload);
      setFeedback({
        type: 'success',
        text: `Lançamento "${updated.description}" atualizado com sucesso.`,
      });
      return;
    }

    const created = await createTransaction(payload);
    setFeedback({
      type: 'success',
      text: `${getTransactionTypeLabel(created.type)} "${created.description}" registrada com sucesso.`,
    });
  }

  async function handleTransferSubmit(payload: TransferPayload) {
    const created = await createTransfer(payload);
    setFeedback({
      type: 'success',
      text: `${getTransferKindLabel(created.direction)} (${getTransferDirectionLabel(created.direction)}) de ${formatCurrency(created.amount)} registrada.`,
    });
  }

  async function handleConfirmDelete(item: FinancialTransaction) {
    await deleteTransaction(item);
    setFeedback({
      type: 'success',
      text: `Lançamento "${item.description}" excluído com sucesso.`,
    });
  }

  async function handleConfirmDeleteTransfer(transfer: AccountTransfer) {
    await deleteTransfer(transfer);
    setFeedback({
      type: 'success',
      text: `Transferência de ${formatCurrency(transfer.amount)} excluída com sucesso.`,
    });
  }

  const selectedCompany = effectiveCompanyId
    ? companies.find((company) => company.id === effectiveCompanyId) ?? null
    : null;

  const transfersSummaryText =
    filteredTransfers.length > 0
      ? ` · ${filteredTransfers.length} ${
          filteredTransfers.length === 1 ? 'transferência' : 'transferências'
        }`
      : '';

  return (
    <SafeAreaView
      style={[styles.safeArea, isMenuInline && styles.safeAreaInline]}
    >
      <View style={[styles.app, isMenuInline && styles.appInline]}>
        <DashboardSidebar isCompact={isMenuInline} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.principal,
            isMenuInline && styles.principalCompact,
          ]}
          showsVerticalScrollIndicator
        >
          {/* Cabeçalho */}
          <View style={styles.header}>
            <View style={styles.headerTitleBlock}>
              <Text style={styles.title}>Fluxo de caixa</Text>
              <Text style={styles.subtitle}>
                Consulte, filtre, edite ou exclua receitas, despesas e
                transferências entre contas.
              </Text>
            </View>

            <View
              style={[
                styles.headerActions,
                isMenuInline && styles.headerActionsCompact,
              ]}
            >
              <ActiveCompanySelector fullWidth={isMenuInline} />

              <Pressable
                style={({ pressed }) => [
                  styles.incomeButton,
                  pressed && styles.incomeButtonPressed,
                ]}
                accessibilityRole="button"
                onPress={() => openCreateModal('INCOME')}
              >
                <PlusIcon size={17} color={BrandColors.white} />
                <Text style={styles.primaryActionText}>Nova receita</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.expenseButton,
                  pressed && styles.expenseButtonPressed,
                ]}
                accessibilityRole="button"
                onPress={() => openCreateModal('EXPENSE')}
              >
                <MinusIcon size={17} color={BrandColors.toPayText} />
                <Text style={styles.expenseActionText}>Nova despesa</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.transferButton,
                  pressed && styles.transferButtonPressed,
                ]}
                accessibilityRole="button"
                onPress={openCreateTransferModal}
              >
                <TransferIcon size={17} color={BrandColors.darkGreen} />
                <Text style={styles.transferActionText}>Transferência</Text>
              </Pressable>
            </View>
          </View>

          {feedback && (
            <View
              style={[
                styles.feedbackBanner,
                feedback.type === 'success'
                  ? styles.feedbackSuccess
                  : styles.feedbackError,
              ]}
              accessibilityRole="alert"
            >
              <Text
                style={[
                  styles.feedbackText,
                  feedback.type === 'success'
                    ? styles.feedbackTextSuccess
                    : styles.feedbackTextError,
                ]}
              >
                {feedback.text}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dispensar aviso"
                onPress={() => setFeedback(null)}
              >
                <CloseIcon
                  size={16}
                  color={
                    feedback.type === 'success'
                      ? BrandColors.toReceiveText
                      : BrandColors.toPayText
                  }
                />
              </Pressable>
            </View>
          )}

          {/* Resumo compacto do recorte filtrado */}
          <View style={styles.summaryGrid}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Receitas no recorte</Text>
              <Text style={[styles.summaryValue, styles.incomeText]}>
                {formatCurrency(summary.incomeTotal)}
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Despesas no recorte</Text>
              <Text style={[styles.summaryValue, styles.expenseText]}>
                {formatCurrency(summary.expenseTotal)}
              </Text>
            </View>

            <View style={[styles.summaryCard, styles.summaryCardDark]}>
              <Text style={styles.summaryLabelLight}>Saldo do recorte</Text>
              <Text style={styles.summaryValueLight}>
                {formatCurrency(summary.balance)}
              </Text>
              <Text style={styles.summaryCountLight}>
                {summary.count}{' '}
                {summary.count === 1 ? 'lançamento' : 'lançamentos'}
                {transfersSummaryText}
              </Text>
            </View>
          </View>

          {/* Barra de filtros combinados */}
          <View style={styles.filtersCard}>
            <View style={styles.filtersRow}>
              <View style={styles.searchWrapper}>
                <TextInput
                  style={styles.searchInput}
                  placeholder="Buscar por descrição, categoria ou conta..."
                  placeholderTextColor="rgba(91, 102, 96, 0.78)"
                  value={searchQuery}
                  onChangeText={handleSearchChange}
                  accessibilityLabel="Buscar no fluxo de caixa"
                />
                {searchQuery.length > 0 && (
                  <Pressable
                    style={styles.clearSearchButton}
                    accessibilityRole="button"
                    accessibilityLabel="Limpar busca"
                    onPress={() => handleSearchChange('')}
                  >
                    <CloseIcon size={15} color={BrandColors.textSoft} />
                  </Pressable>
                )}
              </View>

              <CategoryFilter
                value={selectedCategoryObject ? selectedCategoryObject.id : 'ALL'}
                onChange={setCategoryFilterId}
                context={categoryFilterContext}
                transactionType={categoryFilterTransactionType}
                fullWidth={isMenuInline}
              />

              <AccountFilter
                value={effectiveAccountId}
                onChange={setAccountFilterId}
                accounts={accounts}
                context={
                  contextFilter === 'COMPANY'
                    ? 'COMPANY'
                    : contextFilter === 'PERSONAL'
                      ? 'PERSONAL'
                      : 'todos'
                }
                companyId={effectiveCompanyId}
                fullWidth={isMenuInline}
              />

              {contextFilter !== 'PERSONAL' && companies.length > 0 && (
                <Pressable
                  style={({ pressed }) => [
                    styles.companyFilterTrigger,
                    isMenuInline && styles.fullWidthButton,
                    Boolean(effectiveCompanyId) &&
                      styles.companyFilterTriggerActive,
                    pressed && styles.companyFilterTriggerPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Filtrar por empresa"
                  onPress={() => setCompanyPickerOpen(true)}
                >
                  <BuildingIcon
                    size={15}
                    color={
                      effectiveCompanyId
                        ? BrandColors.darkGreen
                        : BrandColors.textSoft
                    }
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.companyFilterText,
                      Boolean(effectiveCompanyId) &&
                        styles.companyFilterTextActive,
                    ]}
                  >
                    {selectedCompany ? selectedCompany.name : 'Todas as empresas'}
                  </Text>
                </Pressable>
              )}
            </View>

            {/* Chips de Contexto e Tipo */}
            <View style={styles.pillsGroupsRow}>
              <View style={styles.pillGroup}>
                <Text style={styles.pillGroupLabel}>Contexto:</Text>
                {(
                  [
                    { key: 'ALL', label: 'Todos' },
                    { key: 'COMPANY', label: 'Empresa' },
                    { key: 'PERSONAL', label: 'Pessoal' },
                  ] as const
                ).map((option) => {
                  const selected = contextFilter === option.key;
                  return (
                    <Pressable
                      key={option.key}
                      style={[styles.pill, selected && styles.pillSelected]}
                      accessibilityRole="button"
                      onPress={() => setContextFilter(option.key)}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          selected && styles.pillTextSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.pillGroup}>
                <Text style={styles.pillGroupLabel}>Tipo:</Text>
                {(
                  [
                    { key: 'ALL', label: 'Todos' },
                    { key: 'INCOME', label: 'Receitas' },
                    { key: 'EXPENSE', label: 'Despesas' },
                    { key: 'TRANSFER', label: 'Transferências' },
                  ] as const
                ).map((option) => {
                  const selected = typeFilter === option.key;
                  return (
                    <Pressable
                      key={option.key}
                      style={[styles.pill, selected && styles.pillSelected]}
                      accessibilityRole="button"
                      onPress={() => handleSelectTypeFilter(option.key)}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          selected && styles.pillTextSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Período e atalhos rápidos */}
            <View style={styles.periodSection}>
              <View style={styles.pillGroup}>
                <Text style={styles.pillGroupLabel}>Período:</Text>
                {(
                  [
                    { key: 'ALL', label: 'Tudo' },
                    { key: 'THIS_MONTH', label: 'Este mês' },
                    { key: 'LAST_30_DAYS', label: 'Últimos 30 dias' },
                    { key: 'PREV_MONTH', label: 'Mês anterior' },
                  ] as const
                ).map((preset) => {
                  const selected = periodPreset === preset.key;
                  return (
                    <Pressable
                      key={preset.key}
                      style={[styles.pill, selected && styles.pillSelected]}
                      accessibilityRole="button"
                      onPress={() => handleApplyPreset(preset.key)}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          selected && styles.pillTextSelected,
                        ]}
                      >
                        {preset.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.dateInputsRow}>
                <View style={styles.dateField}>
                  <Text style={styles.dateFieldLabel}>De</Text>
                  <TextInput
                    style={[
                      styles.dateInput,
                      Boolean(dateValidation.error) && styles.dateInputError,
                    ]}
                    placeholder="DD/MM/AAAA"
                    placeholderTextColor="rgba(91, 102, 96, 0.72)"
                    maxLength={10}
                    keyboardType="numeric"
                    value={startDateInput}
                    onChangeText={(text) => {
                      setPeriodPreset('CUSTOM');
                      setStartDateInput(formatDateInputMask(text));
                    }}
                    accessibilityLabel="Data inicial do filtro"
                  />
                </View>

                <View style={styles.dateField}>
                  <Text style={styles.dateFieldLabel}>Até</Text>
                  <TextInput
                    style={[
                      styles.dateInput,
                      Boolean(dateValidation.error) && styles.dateInputError,
                    ]}
                    placeholder="DD/MM/AAAA"
                    placeholderTextColor="rgba(91, 102, 96, 0.72)"
                    maxLength={10}
                    keyboardType="numeric"
                    value={endDateInput}
                    onChangeText={(text) => {
                      setPeriodPreset('CUSTOM');
                      setEndDateInput(formatDateInputMask(text));
                    }}
                    accessibilityLabel="Data final do filtro"
                  />
                </View>

                {hasActiveFilters && (
                  <Pressable
                    style={({ pressed }) => [
                      styles.clearFiltersButton,
                      pressed && styles.clearFiltersButtonPressed,
                    ]}
                    accessibilityRole="button"
                    onPress={handleResetFilters}
                  >
                    <Text style={styles.clearFiltersText}>Limpar filtros</Text>
                  </Pressable>
                )}
              </View>

              {dateValidation.error && (
                <Text style={styles.dateErrorText}>{dateValidation.error}</Text>
              )}
            </View>
          </View>

          {/* Listagem principal */}
          <View style={styles.listCard}>
            {isLoading || isLoadingTransfers ? (
              <View style={styles.centerState}>
                <ActivityIndicator size="large" color={BrandColors.darkGreen} />
                <Text style={styles.stateText}>Carregando movimentações...</Text>
              </View>
            ) : error ? (
              <View style={styles.centerState}>
                <Text style={styles.errorStateTitle}>
                  Não foi possível carregar o histórico
                </Text>
                <Text style={styles.stateText}>{error}</Text>
                <Pressable
                  style={styles.retryButton}
                  accessibilityRole="button"
                  onPress={() => reloadTransactions()}
                >
                  <Text style={styles.retryButtonText}>Tentar novamente</Text>
                </Pressable>
              </View>
            ) : feedEntries.length === 0 ? (
              <View style={styles.centerState}>
                <Text style={styles.emptyTitle}>
                  {transactions.length === 0 && transfers.length === 0
                    ? 'Nenhuma movimentação registrada ainda'
                    : 'Nenhuma movimentação encontrada'}
                </Text>
                <Text style={styles.stateText}>
                  {transactions.length === 0 && transfers.length === 0
                    ? 'Registre uma receita, despesa ou transferência para acompanhar o fluxo de caixa.'
                    : 'Ajuste os filtros ou a busca para visualizar outras movimentações.'}
                </Text>
                {hasActiveFilters && (
                  <Pressable
                    style={styles.retryButton}
                    accessibilityRole="button"
                    onPress={handleResetFilters}
                  >
                    <Text style={styles.retryButtonText}>Limpar filtros</Text>
                  </Pressable>
                )}
              </View>
            ) : isMenuInline ? (
              <View style={styles.mobileCardsList}>
                {feedEntries.map((entry) => {
                  if (entry.kind === 'TRANSFER') {
                    const transfer = entry.item;
                    const sourceName =
                      accountNameMap.get(transfer.sourceAccountId) ?? 'Origem';
                    const destName =
                      accountNameMap.get(transfer.destinationAccountId) ??
                      'Destino';

                    return (
                      <View
                        key={`transfer-${transfer.id}`}
                        style={styles.mobileItemCard}
                      >
                        <View style={styles.mobileItemTop}>
                          <View style={styles.mobileItemInfo}>
                            <Text style={styles.rowDescription}>
                              {transfer.description ??
                                getTransferKindLabel(transfer.direction)}
                            </Text>
                            <Text style={styles.rowMeta}>
                              {formatDatePtBr(transfer.date)} ·{' '}
                              {getTransferDirectionLabel(transfer.direction)}
                            </Text>
                            <Text style={styles.rowMeta}>
                              {`${sourceName} → ${destName}`}
                            </Text>
                          </View>

                          <View style={styles.mobileAmountCol}>
                            <Text style={[styles.rowAmount, styles.transferAmountText]}>
                              {formatCurrency(transfer.amount)}
                            </Text>
                            <View style={[styles.typeBadge, styles.badgeTransfer]}>
                              <Text
                                style={[
                                  styles.typeBadgeText,
                                  styles.transferBadgeText,
                                ]}
                              >
                                {transfer.direction === 'COMPANY_TO_PERSONAL'
                                  ? 'Retirada'
                                  : 'Transferência'}
                              </Text>
                            </View>
                          </View>
                        </View>

                        <View style={styles.mobileActionsRow}>
                          <Pressable
                            style={({ pressed }) => [
                              styles.actionChipDanger,
                              pressed && styles.actionChipDangerPressed,
                            ]}
                            accessibilityRole="button"
                            onPress={() => setDeletingTransfer(transfer)}
                          >
                            <TrashIcon size={14} color={BrandColors.toPayText} />
                            <Text style={styles.actionChipDangerText}>
                              Excluir
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    );
                  }

                  const item = entry.item;
                  const isIncome = item.type === 'INCOME';
                  const accountName = accountNameMap.get(item.bankAccountId);

                  return (
                    <View
                      key={`${item.type}-${item.id}`}
                      style={styles.mobileItemCard}
                    >
                      <View style={styles.mobileItemTop}>
                        <View style={styles.mobileItemInfo}>
                          <Text style={styles.rowDescription}>
                            {item.description}
                          </Text>
                          <Text style={styles.rowMeta}>
                            {formatDatePtBr(item.date)} · {item.category}
                          </Text>
                          <Text style={styles.rowMeta}>
                            {getTransactionContextLabel(item.context)}
                            {accountName ? ` · ${accountName}` : ''}
                            {item.paymentMethod
                              ? ` · ${item.paymentMethod}`
                              : ''}
                          </Text>
                        </View>

                        <View style={styles.mobileAmountCol}>
                          <Text
                            style={[
                              styles.rowAmount,
                              isIncome ? styles.incomeText : styles.expenseText,
                            ]}
                          >
                            {`${isIncome ? '+' : '-'} ${formatCurrency(item.amount)}`}
                          </Text>
                          <View
                            style={[
                              styles.typeBadge,
                              isIncome ? styles.badgeIncome : styles.badgeExpense,
                            ]}
                          >
                            <Text
                              style={[
                                styles.typeBadgeText,
                                isIncome
                                  ? styles.incomeText
                                  : styles.expenseText,
                              ]}
                            >
                              {getTransactionTypeLabel(item.type)}
                            </Text>
                          </View>
                        </View>
                      </View>

                      <View style={styles.mobileActionsRow}>
                        <Pressable
                          style={({ pressed }) => [
                            styles.actionChip,
                            pressed && styles.actionChipPressed,
                          ]}
                          accessibilityRole="button"
                          onPress={() => openEditModal(item)}
                        >
                          <EditIcon size={14} color={BrandColors.darkGreen} />
                          <Text style={styles.actionChipText}>Editar</Text>
                        </Pressable>

                        <Pressable
                          style={({ pressed }) => [
                            styles.actionChipDanger,
                            pressed && styles.actionChipDangerPressed,
                          ]}
                          accessibilityRole="button"
                          onPress={() => setDeletingTransaction(item)}
                        >
                          <TrashIcon size={14} color={BrandColors.toPayText} />
                          <Text style={styles.actionChipDangerText}>
                            Excluir
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={styles.table}>
                <View style={styles.tableHeader}>
                  <Text style={[styles.th, styles.colDate]}>Data</Text>
                  <Text style={[styles.th, styles.colDesc]}>Descrição</Text>
                  <Text style={[styles.th, styles.colCategory]}>Categoria</Text>
                  <Text style={[styles.th, styles.colContext]}>Contexto</Text>
                  <Text style={[styles.th, styles.colType]}>Tipo</Text>
                  <Text style={[styles.th, styles.colAmount, styles.textRight]}>
                    Valor
                  </Text>
                  <Text style={[styles.th, styles.colActions, styles.textRight]}>
                    Ações
                  </Text>
                </View>

                {feedEntries.map((entry) => {
                  if (entry.kind === 'TRANSFER') {
                    const transfer = entry.item;
                    const sourceName =
                      accountNameMap.get(transfer.sourceAccountId) ?? 'Origem';
                    const destName =
                      accountNameMap.get(transfer.destinationAccountId) ??
                      'Destino';

                    return (
                      <View
                        key={`transfer-${transfer.id}`}
                        style={styles.tableRow}
                      >
                        <View style={styles.colDate}>
                          <Text style={styles.rowDate}>
                            {formatDatePtBr(transfer.date)}
                          </Text>
                        </View>

                        <View style={styles.colDesc}>
                          <Text numberOfLines={1} style={styles.rowDescription}>
                            {transfer.description ??
                              getTransferKindLabel(transfer.direction)}
                          </Text>
                          <Text numberOfLines={1} style={styles.rowMeta}>
                            {`${sourceName} → ${destName}`}
                          </Text>
                        </View>

                        <View style={styles.colCategory}>
                          <Text numberOfLines={1} style={styles.rowCategory}>
                            Entre contas
                          </Text>
                        </View>

                        <View style={styles.colContext}>
                          <View style={styles.contextBadge}>
                            <Text style={styles.contextBadgeText}>
                              {transfer.direction === 'COMPANY_TO_PERSONAL'
                                ? 'PJ → PF'
                                : 'PF → PJ'}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.colType}>
                          <View style={[styles.typeBadge, styles.badgeTransfer]}>
                            <Text
                              style={[
                                styles.typeBadgeText,
                                styles.transferBadgeText,
                              ]}
                            >
                              {transfer.direction === 'COMPANY_TO_PERSONAL'
                                ? 'Retirada'
                                : 'Transfer.'}
                            </Text>
                          </View>
                        </View>

                        <View style={[styles.colAmount, styles.alignEnd]}>
                          <Text
                            numberOfLines={1}
                            style={[styles.rowAmount, styles.transferAmountText]}
                          >
                            {formatCurrency(transfer.amount)}
                          </Text>
                        </View>

                        <View style={[styles.colActions, styles.rowActions]}>
                          <Pressable
                            style={({ pressed }) => [
                              styles.iconActionDanger,
                              pressed && styles.iconActionDangerPressed,
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel={`Excluir transferência de ${formatCurrency(transfer.amount)}`}
                            onPress={() => setDeletingTransfer(transfer)}
                          >
                            <TrashIcon size={15} color={BrandColors.toPayText} />
                          </Pressable>
                        </View>
                      </View>
                    );
                  }

                  const item = entry.item;
                  const isIncome = item.type === 'INCOME';
                  const accountName = accountNameMap.get(item.bankAccountId);

                  return (
                    <View key={`${item.type}-${item.id}`} style={styles.tableRow}>
                      <View style={styles.colDate}>
                        <Text style={styles.rowDate}>
                          {formatDatePtBr(item.date)}
                        </Text>
                      </View>

                      <View style={styles.colDesc}>
                        <Text numberOfLines={1} style={styles.rowDescription}>
                          {item.description}
                        </Text>
                        {(accountName || item.paymentMethod) && (
                          <Text numberOfLines={1} style={styles.rowMeta}>
                            {[accountName, item.paymentMethod]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                        )}
                      </View>

                      <View style={styles.colCategory}>
                        <Text numberOfLines={1} style={styles.rowCategory}>
                          {item.category}
                        </Text>
                      </View>

                      <View style={styles.colContext}>
                        <View style={styles.contextBadge}>
                          <Text style={styles.contextBadgeText}>
                            {getTransactionContextLabel(item.context)}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.colType}>
                        <View
                          style={[
                            styles.typeBadge,
                            isIncome ? styles.badgeIncome : styles.badgeExpense,
                          ]}
                        >
                          <Text
                            style={[
                              styles.typeBadgeText,
                              isIncome ? styles.incomeText : styles.expenseText,
                            ]}
                          >
                            {getTransactionTypeLabel(item.type)}
                          </Text>
                        </View>
                      </View>

                      <View style={[styles.colAmount, styles.alignEnd]}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.rowAmount,
                            isIncome ? styles.incomeText : styles.expenseText,
                          ]}
                        >
                          {`${isIncome ? '+' : '-'} ${formatCurrency(item.amount)}`}
                        </Text>
                      </View>

                      <View style={[styles.colActions, styles.rowActions]}>
                        <Pressable
                          style={({ pressed }) => [
                            styles.iconActionButton,
                            pressed && styles.iconActionButtonPressed,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Editar lançamento ${item.description}`}
                          onPress={() => openEditModal(item)}
                        >
                          <EditIcon size={15} color={BrandColors.darkGreen} />
                        </Pressable>

                        <Pressable
                          style={({ pressed }) => [
                            styles.iconActionDanger,
                            pressed && styles.iconActionDangerPressed,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Excluir lançamento ${item.description}`}
                          onPress={() => setDeletingTransaction(item)}
                        >
                          <TrashIcon size={15} color={BrandColors.toPayText} />
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>
      </View>

      {/* Modal de seleção de empresa para o filtro combinado */}
      <Modal
        visible={companyPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCompanyPickerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Fechar filtro de empresas"
            onPress={() => setCompanyPickerOpen(false)}
          />
          <View style={styles.companyModalCard} accessibilityViewIsModal>
            <View style={styles.companyModalHeader}>
              <Text style={styles.companyModalTitle}>Filtrar por empresa</Text>
              <Pressable
                style={styles.companyModalClose}
                accessibilityRole="button"
                onPress={() => setCompanyPickerOpen(false)}
              >
                <CloseIcon size={17} color={BrandColors.textSoft} />
              </Pressable>
            </View>

            <ScrollView style={styles.companyModalList}>
              <Pressable
                style={({ pressed }) => [
                  styles.companyOptionRow,
                  !effectiveCompanyId && styles.companyOptionRowSelected,
                  pressed && effectiveCompanyId && styles.companyOptionRowPressed,
                ]}
                accessibilityRole="button"
                onPress={() => {
                  setCompanyFilterId(null);
                  setCompanyPickerOpen(false);
                }}
              >
                <Text style={styles.companyOptionName}>Todas as empresas</Text>
                {!effectiveCompanyId && (
                  <CheckIcon size={16} color={BrandColors.darkGreen} />
                )}
              </Pressable>

              {companies.map((company) => {
                const selected = company.id === effectiveCompanyId;
                return (
                  <Pressable
                    key={company.id}
                    style={({ pressed }) => [
                      styles.companyOptionRow,
                      selected && styles.companyOptionRowSelected,
                      pressed && !selected && styles.companyOptionRowPressed,
                    ]}
                    accessibilityRole="button"
                    onPress={() => {
                      setCompanyFilterId(company.id);
                      setCompanyPickerOpen(false);
                    }}
                  >
                    <Text style={styles.companyOptionName}>{company.name}</Text>
                    {selected && (
                      <CheckIcon size={16} color={BrandColors.darkGreen} />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <TransactionFormModal
        visible={formModalVisible}
        transaction={editingTransaction}
        defaultType={modalDefaultType}
        defaultContext={contextFilter === 'PERSONAL' ? 'PERSONAL' : 'COMPANY'}
        defaultBankAccountId={effectiveAccountId}
        accounts={accounts}
        onClose={() => {
          setFormModalVisible(false);
          setEditingTransaction(null);
        }}
        onSubmit={handleFormSubmit}
      />

      <TransferFormModal
        visible={effectiveTransferModalOpen}
        defaultDirection={
          contextFilter === 'PERSONAL'
            ? 'PERSONAL_TO_COMPANY'
            : 'COMPANY_TO_PERSONAL'
        }
        accounts={accounts}
        onClose={closeTransferModal}
        onSubmit={handleTransferSubmit}
      />

      <DeleteTransactionModal
        visible={deletingTransaction !== null}
        transaction={deletingTransaction}
        accountName={
          deletingTransaction
            ? accountNameMap.get(deletingTransaction.bankAccountId) ?? null
            : null
        }
        onClose={() => setDeletingTransaction(null)}
        onConfirm={handleConfirmDelete}
      />

      <DeleteTransferModal
        visible={deletingTransfer !== null}
        transfer={deletingTransfer}
        sourceAccountName={
          deletingTransfer
            ? accountNameMap.get(deletingTransfer.sourceAccountId) ?? null
            : null
        }
        destinationAccountName={
          deletingTransfer
            ? accountNameMap.get(deletingTransfer.destinationAccountId) ?? null
            : null
        }
        onClose={() => setDeletingTransfer(null)}
        onConfirm={handleConfirmDeleteTransfer}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BrandColors.lightGray,
  },
  safeAreaInline: {
    backgroundColor: BrandColors.darkGreen,
  },
  app: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    minWidth: 0,
  },
  appInline: {
    flexDirection: 'column',
  },
  scroll: {
    flex: 1,
    minWidth: 0,
    backgroundColor: BrandColors.lightGray,
  },
  principal: {
    paddingTop: 26,
    paddingHorizontal: 39,
    paddingBottom: 40,
    gap: 20,
  },
  principalCompact: {
    paddingTop: 22,
    paddingHorizontal: 16,
    paddingBottom: 32,
  },

  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
  },
  headerTitleBlock: {
    flexShrink: 1,
    minWidth: 220,
  },
  title: {
    fontFamily: FontFamily.title,
    fontSize: 30,
    lineHeight: 37,
    color: BrandColors.darkGreen,
  },
  subtitle: {
    marginTop: 4,
    fontFamily: FontFamily.body,
    fontSize: 15,
    color: BrandColors.textSoft,
  },
  headerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  headerActionsCompact: {
    width: '100%',
  },
  incomeButton: {
    height: 43,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: BrandColors.darkGreen,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  incomeButtonPressed: {
    backgroundColor: BrandColors.greenHover,
  },
  primaryActionText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.white,
  },
  expenseButton: {
    height: 43,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E4B8B4',
    backgroundColor: BrandColors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  expenseButtonPressed: {
    backgroundColor: '#FDF4F3',
  },
  expenseActionText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.toPayText,
  },
  transferButton: {
    height: 43,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  transferButtonPressed: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: '#F4F8F2',
  },
  transferActionText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.darkGreen,
  },

  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  feedbackSuccess: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  feedbackError: {
    backgroundColor: BrandColors.toPayBg,
  },
  feedbackText: {
    flex: 1,
    fontFamily: FontFamily.bodyMedium,
    fontSize: 14,
  },
  feedbackTextSuccess: {
    color: BrandColors.toReceiveText,
  },
  feedbackTextError: {
    color: BrandColors.toPayText,
  },

  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  summaryCard: {
    flexGrow: 1,
    flexBasis: 200,
    minWidth: 0,
    padding: 18,
    borderRadius: 18,
    backgroundColor: BrandColors.white,
    gap: 6,
  },
  summaryCardDark: {
    backgroundColor: BrandColors.darkGreen,
  },
  summaryLabel: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  summaryValue: {
    fontFamily: FontFamily.title,
    fontSize: 25,
    color: BrandColors.text,
  },
  summaryLabelLight: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: 'rgba(232, 234, 229, 0.86)',
  },
  summaryValueLight: {
    fontFamily: FontFamily.title,
    fontSize: 25,
    color: BrandColors.white,
  },
  summaryCountLight: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: 'rgba(232, 234, 229, 0.8)',
  },

  filtersCard: {
    padding: 18,
    borderRadius: 20,
    backgroundColor: BrandColors.white,
    gap: 14,
  },
  filtersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  searchWrapper: {
    flexGrow: 1,
    flexBasis: 250,
    minWidth: 0,
    position: 'relative',
    justifyContent: 'center',
  },
  searchInput: {
    height: 40,
    paddingLeft: 14,
    paddingRight: 36,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: BrandColors.text,
  },
  clearSearchButton: {
    position: 'absolute',
    right: 10,
    padding: 4,
  },
  companyFilterTrigger: {
    height: 40,
    maxWidth: 230,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fullWidthButton: {
    maxWidth: '100%',
    width: '100%',
  },
  companyFilterTriggerActive: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: '#F4F8F2',
  },
  companyFilterTriggerPressed: {
    borderColor: BrandColors.darkGreen,
  },
  companyFilterText: {
    flexShrink: 1,
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  companyFilterTextActive: {
    fontFamily: FontFamily.bodyBold,
    color: BrandColors.darkGreen,
  },

  pillsGroupsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 16,
  },
  pillGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
  },
  pillGroupLabel: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.textSoft,
    marginRight: 2,
  },
  pill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
  },
  pillSelected: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: '#EEF6EB',
  },
  pillText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  pillTextSelected: {
    fontFamily: FontFamily.bodyBold,
    color: BrandColors.darkGreen,
  },

  periodSection: {
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: BrandColors.lightGray,
  },
  dateInputsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
  },
  dateField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateFieldLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  dateInput: {
    width: 126,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: BrandColors.text,
  },
  dateInputError: {
    borderColor: BrandColors.toPayText,
  },
  dateErrorText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: BrandColors.toPayText,
  },
  clearFiltersButton: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: BrandColors.lightGray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearFiltersButtonPressed: {
    opacity: 0.85,
  },
  clearFiltersText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.darkGreen,
  },

  listCard: {
    padding: 20,
    borderRadius: 20,
    backgroundColor: BrandColors.white,
  },
  centerState: {
    paddingVertical: 36,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontFamily: FontFamily.title,
    fontSize: 18,
    color: BrandColors.text,
    textAlign: 'center',
  },
  errorStateTitle: {
    fontFamily: FontFamily.title,
    fontSize: 18,
    color: BrandColors.toPayText,
    textAlign: 'center',
  },
  stateText: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: BrandColors.textSoft,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 4,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: BrandColors.darkGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.white,
  },

  table: {
    width: '100%',
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: BrandColors.lightGray,
  },
  th: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: BrandColors.lightGray,
  },
  colDate: {
    width: 96,
  },
  colDesc: {
    flex: 2,
    minWidth: 0,
    gap: 2,
  },
  colCategory: {
    flex: 1.1,
    minWidth: 0,
  },
  colContext: {
    width: 96,
  },
  colType: {
    width: 96,
  },
  colAmount: {
    width: 128,
  },
  colActions: {
    width: 82,
  },
  textRight: {
    textAlign: 'right',
  },
  alignEnd: {
    alignItems: 'flex-end',
  },
  rowDate: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  rowDescription: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  rowMeta: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  rowCategory: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: BrandColors.text,
  },
  contextBadge: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 999,
    backgroundColor: BrandColors.lightGray,
  },
  contextBadgeText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: BrandColors.text,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 999,
  },
  badgeIncome: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  badgeExpense: {
    backgroundColor: BrandColors.toPayBg,
  },
  badgeTransfer: {
    backgroundColor: '#E7EFE5',
  },
  typeBadgeText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
  },
  transferBadgeText: {
    color: BrandColors.darkGreen,
  },
  rowAmount: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
  },
  transferAmountText: {
    color: BrandColors.darkGreen,
  },
  incomeText: {
    color: BrandColors.toReceiveText,
  },
  expenseText: {
    color: BrandColors.toPayText,
  },
  rowActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 6,
  },
  iconActionButton: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: BrandColors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.white,
  },
  iconActionButtonPressed: {
    backgroundColor: '#EEF6EB',
  },
  iconActionDanger: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E8C5C2',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.white,
  },
  iconActionDangerPressed: {
    backgroundColor: BrandColors.toPayBg,
  },

  mobileCardsList: {
    gap: 12,
  },
  mobileItemCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BrandColors.lightGray,
    backgroundColor: '#FAFBF9',
    gap: 12,
  },
  mobileItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  mobileItemInfo: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  mobileAmountCol: {
    alignItems: 'flex-end',
    gap: 6,
  },
  mobileActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: BrandColors.lightGray,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
  },
  actionChipPressed: {
    backgroundColor: '#EEF6EB',
  },
  actionChipText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.darkGreen,
  },
  actionChipDanger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E8C5C2',
    backgroundColor: BrandColors.white,
  },
  actionChipDangerPressed: {
    backgroundColor: BrandColors.toPayBg,
  },
  actionChipDangerText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.toPayText,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 42, 32, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  companyModalCard: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '75%',
    borderRadius: 18,
    backgroundColor: BrandColors.white,
    padding: 18,
    gap: 12,
  },
  companyModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  companyModalTitle: {
    fontFamily: FontFamily.title,
    fontSize: 18,
    color: BrandColors.darkGreen,
  },
  companyModalClose: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  companyModalList: {
    flexShrink: 1,
  },
  companyOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 11,
  },
  companyOptionRowSelected: {
    backgroundColor: '#EEF6EB',
  },
  companyOptionRowPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  companyOptionName: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 14,
    color: BrandColors.text,
  },
});
