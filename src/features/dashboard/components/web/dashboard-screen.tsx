import React, { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Redirect, router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandColors } from '@shared';
import { useResponsive } from '@shared/hooks';
import { useAccounts } from '@features/accounts/context';
import { roundCurrency } from '@features/accounts/validation';
import { isLoggedIn } from '@features/auth';
import { useCompanies } from '@features/companies/context';
import {
  TransactionFormModal,
  TransferFormModal,
  useTransactions,
  type FinancialTransaction,
  type TransactionContext,
  type TransactionType,
} from '@features/transactions';
import { useWebDashboardMetrics } from '../../hooks/use-dashboard-data';
import type { WebDashboardRecentItem } from '../../service/dashboard.service';
import type { FinancialContext } from '../../types';
import { CategoryBreakdown } from './category-breakdown';
import { CashFlowChart } from './cash-flow-chart';
import { DashboardHeader } from './dashboard-header';
import { DashboardSidebar } from './dashboard-sidebar';
import { FinancialIndicators } from './financial-indicators';
import { QuickShortcuts } from './quick-shortcuts';
import { TransactionsTable } from './transactions-table';
import { UpcomingDues } from './upcoming-dues';

/** Notas do indicador "Saldo atual" por contexto (dashboard.js do site). */
const CONTEXT_NOTES: Record<FinancialContext, string> = {
  todos: 'Todas as contas',
  empresa: 'Contas da empresa',
  pessoal: 'Contas pessoais',
};

interface DashboardLineProps {
  /** ≥ 1100px: os dois cartões dividem a linha (626fr / 399fr). */
  split: boolean;
  first: ReactNode;
  second: ReactNode;
}

/** Linha de cartões (`.linha` do dashboard.css). */
function DashboardLine({ split, first, second }: DashboardLineProps) {
  return (
    <View style={[styles.line, !split && styles.lineStacked]}>
      <View style={split ? styles.linePrimary : styles.lineItem}>{first}</View>
      <View style={split ? styles.lineSecondary : styles.lineItem}>{second}</View>
    </View>
  );
}

/**
 * Tela inicial interna (dashboard.html + dashboard.css + dashboard.js).
 * Rota protegida (guarda.js): sem sessão, volta para o login.
 */
export function DashboardScreen() {
  const { columns, isCardsStacked, isMenuInline } = useResponsive();
  const { activeCompany } = useCompanies();
  const { accounts, getAccountsByContext } = useAccounts();
  const { transactions } = useTransactions();

  const [context, setContext] = useState<FinancialContext>('todos');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [transferModalVisible, setTransferModalVisible] = useState(false);
  const [modalDefaultType, setModalDefaultType] = useState<TransactionType>('EXPENSE');
  const [editingTransaction, setEditingTransaction] =
    useState<FinancialTransaction | null>(null);

  const visibleAccounts = useMemo(
    () =>
      getAccountsByContext(
        context,
        context === 'empresa' ? activeCompany?.id ?? null : null
      ),
    [activeCompany?.id, context, getAccountsByContext]
  );

  const effectiveAccountId = useMemo(() => {
    if (!selectedAccountId) return null;
    return visibleAccounts.some((account) => account.id === selectedAccountId)
      ? selectedAccountId
      : null;
  }, [selectedAccountId, visibleAccounts]);

  const apiContext = useMemo(
    () =>
      context === 'empresa'
        ? 'COMPANY'
        : context === 'pessoal'
          ? 'PERSONAL'
          : undefined,
    [context]
  );

  const metricsQuery = useWebDashboardMetrics({
    context: apiContext,
    bankAccountId: effectiveAccountId,
  });

  const localAccountsBalance = useMemo(() => {
    if (effectiveAccountId) {
      const selected = visibleAccounts.find((account) => account.id === effectiveAccountId);
      return selected?.currentBalance ?? 0;
    }
    return roundCurrency(
      visibleAccounts.reduce((sum, account) => sum + account.currentBalance, 0)
    );
  }, [effectiveAccountId, visibleAccounts]);

  const saldoAtual = useMemo(() => {
    if (!metricsQuery.data) {
      return localAccountsBalance;
    }
    if (apiContext === 'COMPANY') {
      return metricsQuery.data.balances.company;
    }
    if (apiContext === 'PERSONAL') {
      return metricsQuery.data.balances.personal;
    }
    return metricsQuery.data.balances.total;
  }, [apiContext, localAccountsBalance, metricsQuery.data]);

  const fallbackRecentTransactions = useMemo<WebDashboardRecentItem[]>(() => {
    return transactions
      .filter((tx) => {
        if (apiContext && tx.context !== apiContext) return false;
        if (effectiveAccountId && tx.bankAccountId !== effectiveAccountId) return false;
        return true;
      })
      .slice(0, 10)
      .map((tx) => ({
        id: tx.id,
        type: tx.type,
        date: tx.date,
        description: tx.description,
        category: tx.category,
        context: tx.context,
        amount: tx.amount,
        bankAccountId: tx.bankAccountId,
      }));
  }, [apiContext, effectiveAccountId, transactions]);

  const recentTransactions =
    metricsQuery.data?.recentTransactions ?? fallbackRecentTransactions;

  if (!isLoggedIn()) {
    return <Redirect href="/login" />;
  }

  const defaultModalContext: TransactionContext =
    context === 'pessoal' ? 'PERSONAL' : 'COMPANY';

  function openNewTransaction(type: TransactionType) {
    setEditingTransaction(null);
    setModalDefaultType(type);
    setModalVisible(true);
  }

  function handleSelectRecent(recent: WebDashboardRecentItem) {
    const full = transactions.find(
      (tx) => tx.id === recent.id && tx.type === recent.type
    );
    setEditingTransaction(
      full ?? {
        id: recent.id,
        type: recent.type,
        amount: recent.amount,
        date: recent.date,
        description: recent.description,
        category: recent.category,
        categoryType: 'STANDARD',
        context: recent.context,
        bankAccountId: recent.bankAccountId,
        paymentMethod: null,
      }
    );
    setModalVisible(true);
  }

  const selectedAccount = effectiveAccountId
    ? visibleAccounts.find((account) => account.id === effectiveAccountId) ?? null
    : null;

  const saldoNote = selectedAccount
    ? `Conta: ${selectedAccount.name}`
    : context === 'empresa' && activeCompany
      ? `Contas de ${activeCompany.name}`
      : CONTEXT_NOTES[context];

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
          <DashboardHeader
            context={context}
            onChange={setContext}
            isCompact={isMenuInline}
            searchQuery={searchQuery}
            onChangeSearch={setSearchQuery}
            onPressNewTransaction={() => openNewTransaction('EXPENSE')}
          />

          <FinancialIndicators
            saldoNote={saldoNote}
            saldoAtual={saldoAtual}
            receitas={metricsQuery.data?.summary.income ?? 0}
            despesas={metricsQuery.data?.summary.expense ?? 0}
            resultado={metricsQuery.data?.summary.result ?? 0}
            retiradas={metricsQuery.data?.withdrawals.total ?? 0}
            retiradasCount={metricsQuery.data?.withdrawals.count ?? 0}
            onPressSaldo={() => router.push('/contas')}
            onPressRetiradas={() => setTransferModalVisible(true)}
            columns={columns}
          />

          <DashboardLine
            split={!isCardsStacked}
            first={<CashFlowChart data={metricsQuery.data?.cashFlow} />}
            second={<UpcomingDues />}
          />

          <QuickShortcuts
            columns={columns}
            onPressNewIncome={() => openNewTransaction('INCOME')}
            onPressNewExpense={() => openNewTransaction('EXPENSE')}
            onPressNewTransfer={() => setTransferModalVisible(true)}
            onPressCashFlow={() => router.push('/fluxo-de-caixa')}
          />

          <DashboardLine
            split={!isCardsStacked}
            first={
              <TransactionsTable
                hideCategoryColumn={isMenuInline}
                selectedAccountId={effectiveAccountId}
                onChangeAccountId={setSelectedAccountId}
                context={context}
                companyId={context === 'empresa' ? activeCompany?.id ?? null : null}
                transactions={recentTransactions}
                searchQuery={searchQuery}
                onPressViewAll={() => router.push('/fluxo-de-caixa')}
                onSelectTransaction={handleSelectRecent}
              />
            }
            second={<CategoryBreakdown items={metricsQuery.data?.categories} />}
          />
        </ScrollView>
      </View>

      <TransactionFormModal
        visible={modalVisible}
        transaction={editingTransaction}
        defaultType={modalDefaultType}
        defaultContext={defaultModalContext}
        defaultBankAccountId={effectiveAccountId}
        accounts={accounts}
        onClose={() => {
          setModalVisible(false);
          setEditingTransaction(null);
        }}
      />

      <TransferFormModal
        visible={transferModalVisible}
        defaultDirection="COMPANY_TO_PERSONAL"
        accounts={accounts}
        onClose={() => setTransferModalVisible(false)}
      />
    </SafeAreaView>
  );
}

// O botão "Sair" do perfil é parte do menu (dashboard-sidebar).
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BrandColors.lightGray,
  },
  // No modo compacto o menu é a primeira faixa da tela (fundo verde).
  safeAreaInline: {
    backgroundColor: BrandColors.darkGreen,
  },

  // .app: grid 251px + 1fr (desktop) / coluna única (≤800px).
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

  // .principal: padding 26px 39px 40px de altura, gap 27px.
  principal: {
    paddingTop: 26,
    paddingHorizontal: 39,
    paddingBottom: 40,
    gap: 27,
  },
  principalCompact: {
    // Media query ≤800px: padding 24px 16px 32px.
    paddingTop: 24,
    paddingHorizontal: 16,
    paddingBottom: 32,
  },

  line: {
    flexDirection: 'row',
    gap: 19,
    minWidth: 0,
  },
  lineStacked: {
    flexDirection: 'column',
    gap: 19,
  },
  linePrimary: {
    // 626fr / 399fr do CSS = base 0 com crescimento proporcional.
    flexGrow: 626,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  lineSecondary: {
    flexGrow: 399,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  lineItem: {
    minWidth: 0,
  },
});
