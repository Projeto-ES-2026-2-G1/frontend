import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Redirect, router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import {
  FeedbackBanner,
  MobileAppShell,
  PrimaryButton,
  SearchBar,
  SegmentedControl,
} from '@shared/components';
import { colors, FontFamily, radius, shadow } from '@shared/constants';
import { formatCurrency } from '@shared/utils';
import { logOut, useIsLoggedIn } from '@features/auth';
import { ActiveCompanyPickerMobile } from '@features/companies/components/mobile/active-company-picker';
import { useCompanies } from '@features/companies/context';
import { useAccounts } from '../../context';
import type {
  AccountContextFilter,
  BankAccount,
  BankAccountPayload,
} from '../../types';
import { getAccountContextLabel } from '../../validation';
import { AccountCardMobile } from './account-card';
import { AccountFormSheetMobile } from './account-form-sheet';
import { DeleteAccountSheetMobile } from './delete-account-sheet';

interface FeedbackMessage {
  variant: 'success' | 'error';
  text: string;
}

const CONTEXT_FILTER_OPTIONS: { key: AccountContextFilter; label: string }[] = [
  { key: 'todos', label: 'Todas' },
  { key: 'empresa', label: 'Empresa' },
  { key: 'pessoal', label: 'Pessoal' },
];

function pluralizeAccounts(count: number): string {
  return count === 1 ? '1 conta' : `${count} contas`;
}

/**
 * Tela Mobile de gestão de contas financeiras pessoais e empresariais (`/contas`, entrega F4.5).
 * Rota protegida: sem sessão autenticada, redireciona para `/login`.
 */
export function AccountsScreenMobile() {
  const authenticated = useIsLoggedIn();
  const { companies, activeCompany, activeCompanyId, primaryCompany } =
    useCompanies();
  const {
    accounts,
    personalAccounts,
    companyAccounts,
    totalBalance,
    personalBalance,
    companyBalance,
    isLoading,
    error,
    reloadAccounts,
    createAccount,
    updateAccount,
    deleteAccount,
  } = useAccounts();

  const [searchQuery, setSearchQuery] = useState('');
  const [contextFilter, setContextFilter] =
    useState<AccountContextFilter>('todos');
  const [formVisible, setFormVisible] = useState(false);
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [deletingAccount, setDeletingAccount] = useState<BankAccount | null>(
    null
  );
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);

  const filteredAccounts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return accounts.filter((account) => {
      if (contextFilter === 'pessoal' && account.context !== 'PERSONAL') {
        return false;
      }
      if (contextFilter === 'empresa' && account.context !== 'COMPANY') {
        return false;
      }

      if (!query) return true;

      const contextLabel = getAccountContextLabel(account, companies);
      const searchable = [
        account.name,
        account.financialInstitution,
        account.agency,
        account.accountNumber,
        contextLabel,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return searchable.includes(query);
    });
  }, [accounts, companies, contextFilter, searchQuery]);

  if (!authenticated) {
    return <Redirect href="/login" />;
  }

  const defaultCompanyId =
    activeCompanyId ?? primaryCompany?.id ?? companies[0]?.id ?? null;

  function handleOpenCreate() {
    setEditingAccount(null);
    setFormVisible(true);
  }

  function handleOpenEdit(account: BankAccount) {
    setEditingAccount(account);
    setFormVisible(true);
  }

  function handleCloseForm() {
    setFormVisible(false);
    setEditingAccount(null);
  }

  async function handleSubmitForm(payload: BankAccountPayload) {
    if (editingAccount) {
      await updateAccount(editingAccount.id, payload);
      setFeedback({
        variant: 'success',
        text: `Conta "${payload.name}" atualizada com sucesso.`,
      });
      return;
    }

    await createAccount(payload);
    setFeedback({
      variant: 'success',
      text: `Conta "${payload.name}" cadastrada com sucesso.`,
    });
  }

  async function handleConfirmDelete(account: BankAccount) {
    await deleteAccount(account.id);
    setFeedback({
      variant: 'success',
      text: `Conta "${account.name}" excluída com sucesso.`,
    });
  }

  function handleResetFilters() {
    setSearchQuery('');
    setContextFilter('todos');
  }

  const counterLabel =
    accounts.length === 1
      ? `Exibindo ${filteredAccounts.length} de 1 conta`
      : `Exibindo ${filteredAccounts.length} de ${accounts.length} contas`;

  return (
    <MobileAppShell
      activeDrawerKey="contas"
      title="Contas financeiras"
      subtitle="Saldos pessoais e empresariais"
      activeCompanyName={activeCompany?.name}
      headerRight={
        <TouchableOpacity
          style={styles.addButton}
          onPress={handleOpenCreate}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Nova conta financeira"
        >
          <Feather name="plus" size={20} color={colors.surface} />
        </TouchableOpacity>
      }
      onLogout={() => {
        logOut();
        router.replace('/login');
      }}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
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
            title="Erro ao carregar contas"
            message={error}
            actionLabel="Tentar novamente"
            onAction={() => {
              void reloadAccounts();
            }}
            style={styles.mx}
          />
        ) : null}

        {/* Resumo de saldos */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.summaryRow}
        >
          <View style={[styles.summaryCard, styles.summaryCardDark]}>
            <Text style={styles.summaryLabelLight}>Saldo consolidado</Text>
            <Text
              style={styles.summaryValueLight}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatCurrency(totalBalance)}
            </Text>
            <Text style={styles.summaryNoteLight}>
              {pluralizeAccounts(accounts.length)} no total
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Contas empresariais</Text>
            <Text
              style={[
                styles.summaryValue,
                companyBalance < 0 && styles.summaryValueNegative,
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatCurrency(companyBalance)}
            </Text>
            <Text style={styles.summaryNote}>
              {pluralizeAccounts(companyAccounts.length)}
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Contas pessoais</Text>
            <Text
              style={[
                styles.summaryValue,
                personalBalance < 0 && styles.summaryValueNegative,
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatCurrency(personalBalance)}
            </Text>
            <Text style={styles.summaryNote}>
              {pluralizeAccounts(personalAccounts.length)}
            </Text>
          </View>
        </ScrollView>

        {companies.length > 1 ? (
          <ActiveCompanyPickerMobile style={styles.mx} />
        ) : null}

        {accounts.length > 0 ? (
          <View style={[styles.filtersBlock, styles.mx]}>
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Buscar por nome, banco, agência ou empresa"
            />
            <SegmentedControl
              options={CONTEXT_FILTER_OPTIONS}
              value={contextFilter}
              onChange={setContextFilter}
            />
            <Text style={styles.counter}>{counterLabel}</Text>
          </View>
        ) : null}

        {isLoading && accounts.length === 0 ? (
          <View style={[styles.stateCard, styles.mx]}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.stateSubtitle}>Carregando contas...</Text>
          </View>
        ) : accounts.length === 0 ? (
          <View style={[styles.stateCard, styles.mx]}>
            <View style={styles.stateIcon}>
              <Feather name="credit-card" size={24} color={colors.primary} />
            </View>
            <Text style={styles.stateTitle}>Nenhuma conta cadastrada</Text>
            <Text style={styles.stateSubtitle}>
              Cadastre suas contas bancárias ou carteiras para separar seus
              saldos pessoais e empresariais.
            </Text>
            <PrimaryButton
              title="Cadastrar primeira conta"
              icon="plus"
              onPress={handleOpenCreate}
              style={styles.stateCta}
            />
          </View>
        ) : filteredAccounts.length === 0 ? (
          <View style={[styles.stateCard, styles.mx]}>
            <View style={styles.stateIcon}>
              <Feather name="search" size={22} color={colors.primary} />
            </View>
            <Text style={styles.stateTitle}>Nenhuma conta encontrada</Text>
            <Text style={styles.stateSubtitle}>
              Ajuste os filtros ou o termo de busca para visualizar suas contas.
            </Text>
            <PrimaryButton
              title="Limpar filtros"
              variant="outline"
              size="sm"
              onPress={handleResetFilters}
            />
          </View>
        ) : (
          <View style={[styles.list, styles.mx]}>
            {filteredAccounts.map((account) => (
              <AccountCardMobile
                key={account.id}
                account={account}
                contextLabel={getAccountContextLabel(account, companies)}
                onEdit={handleOpenEdit}
                onDelete={setDeletingAccount}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <AccountFormSheetMobile
        visible={formVisible}
        account={editingAccount}
        companies={companies}
        defaultCompanyId={defaultCompanyId}
        defaultContext={contextFilter === 'pessoal' ? 'PERSONAL' : 'COMPANY'}
        onClose={handleCloseForm}
        onSubmit={handleSubmitForm}
      />

      <DeleteAccountSheetMobile
        visible={Boolean(deletingAccount)}
        account={deletingAccount}
        contextLabel={
          deletingAccount
            ? getAccountContextLabel(deletingAccount, companies)
            : ''
        }
        onClose={() => setDeletingAccount(null)}
        onConfirm={handleConfirmDelete}
      />
    </MobileAppShell>
  );
}

export default AccountsScreenMobile;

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
  scrollContent: {
    paddingTop: 4,
    paddingBottom: 28,
    gap: 16,
  },
  summaryRow: {
    paddingHorizontal: 20,
    gap: 12,
  },
  summaryCard: {
    width: 184,
    minHeight: 108,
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
    color: colors.text,
    marginVertical: 6,
  },
  summaryValueNegative: {
    color: colors.danger,
  },
  summaryValueLight: {
    fontFamily: FontFamily.title,
    fontSize: 20,
    color: colors.surface,
    marginVertical: 6,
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
  counter: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.textMuted,
  },
  list: {
    gap: 12,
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
