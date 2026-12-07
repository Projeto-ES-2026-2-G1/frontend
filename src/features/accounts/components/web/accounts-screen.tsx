import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandColors, FontFamily, formatCurrency } from '@shared';
import { useResponsive } from '@shared/hooks';
import { isLoggedIn } from '@features/auth';
import { ActiveCompanySelector } from '@features/companies/components/web/active-company-selector';
import { useCompanies } from '@features/companies/context';
import { DashboardSidebar } from '@features/dashboard/components/web/dashboard-sidebar';
import { PlusIcon } from '@features/dashboard/components/web/icons';
import { useAccounts } from '../../context';
import type { AccountContextFilter, BankAccount, BankAccountPayload } from '../../types';
import { getAccountContextLabel } from '../../validation';
import { AccountCard } from './account-card';
import { AccountFormModal } from './account-form-modal';
import { DeleteAccountModal } from './delete-account-modal';
import { CloseIcon, WalletIcon } from './icons';

interface FeedbackMessage {
  type: 'success' | 'error';
  text: string;
}

const CONTEXT_FILTER_OPTIONS: { value: AccountContextFilter; label: string }[] = [
  { value: 'todos', label: 'Todas' },
  { value: 'empresa', label: 'Empresa' },
  { value: 'pessoal', label: 'Pessoal' },
];

/**
 * Tela Web de gestão de contas financeiras pessoais e empresariais (`/contas`, entrega F4.4).
 * Rota protegida: sem sessão autenticada, redireciona para `/login`.
 */
export function AccountsScreen() {
  const { isMenuInline } = useResponsive();
  const { companies, activeCompanyId, primaryCompany } = useCompanies();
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
  const [contextFilter, setContextFilter] = useState<AccountContextFilter>('todos');
  const [formModalVisible, setFormModalVisible] = useState(false);
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [deletingAccount, setDeletingAccount] = useState<BankAccount | null>(null);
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

  if (!isLoggedIn()) {
    return <Redirect href="/login" />;
  }

  const defaultCompanyId = activeCompanyId ?? primaryCompany?.id ?? companies[0]?.id ?? null;

  function handleOpenCreate() {
    setEditingAccount(null);
    setFormModalVisible(true);
  }

  function handleOpenEdit(account: BankAccount) {
    setEditingAccount(account);
    setFormModalVisible(true);
  }

  function handleCloseFormModal() {
    setFormModalVisible(false);
    setEditingAccount(null);
  }

  async function handleSubmitForm(payload: BankAccountPayload) {
    if (editingAccount) {
      await updateAccount(editingAccount.id, payload);
      setFeedback({
        type: 'success',
        text: `Conta "${payload.name}" atualizada com sucesso.`,
      });
      return;
    }

    await createAccount(payload);
    setFeedback({
      type: 'success',
      text: `Conta "${payload.name}" cadastrada com sucesso.`,
    });
  }

  async function handleConfirmDelete(account: BankAccount) {
    await deleteAccount(account.id);
    setFeedback({
      type: 'success',
      text: `Conta "${account.name}" excluída com sucesso.`,
    });
  }

  function handleResetFilters() {
    setSearchQuery('');
    setContextFilter('todos');
  }

  const hasActiveFilters = searchQuery.trim().length > 0 || contextFilter !== 'todos';

  return (
    <SafeAreaView style={[styles.safeArea, isMenuInline && styles.safeAreaInline]}>
      <View style={[styles.app, isMenuInline && styles.appInline]}>
        <DashboardSidebar isCompact={isMenuInline} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.principal, isMenuInline && styles.principalCompact]}
          showsVerticalScrollIndicator
        >
          {/* Cabeçalho da página */}
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>Contas financeiras</Text>
              <Text style={styles.subtitle}>
                Cadastre e acompanhe suas contas pessoais e empresariais com saldos atualizados.
              </Text>
            </View>

            <View style={[styles.headerActions, isMenuInline && styles.headerActionsCompact]}>
              <ActiveCompanySelector fullWidth={isMenuInline} />

              <Pressable
                style={({ pressed }) => [
                  styles.newAccountButton,
                  pressed && styles.newAccountButtonPressed,
                ]}
                accessibilityRole="button"
                onPress={handleOpenCreate}
              >
                <PlusIcon size={20} color={BrandColors.white} />
                <Text style={styles.newAccountButtonText}>Nova conta</Text>
              </Pressable>
            </View>
          </View>

          {/* Resumo rápido de saldos */}
          <View style={styles.summaryRow}>
            <View style={[styles.summaryCard, styles.summaryCardDark]}>
              <Text style={styles.summaryLabelLight}>Saldo consolidado</Text>
              <Text style={styles.summaryValueLight}>{formatCurrency(totalBalance)}</Text>
              <Text style={styles.summaryNoteLight}>
                {accounts.length === 1
                  ? '1 conta cadastrada'
                  : `${accounts.length} contas cadastradas`}
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Contas empresariais</Text>
              <Text style={styles.summaryValue}>{formatCurrency(companyBalance)}</Text>
              <Text style={styles.summaryNote}>
                {companyAccounts.length === 1
                  ? '1 conta vinculada a empresa'
                  : `${companyAccounts.length} contas vinculadas a empresas`}
              </Text>
            </View>

            <View style={[styles.summaryCard, styles.summaryCardLight]}>
              <Text style={styles.summaryLabelSoftDark}>Contas pessoais</Text>
              <Text style={styles.summaryValue}>{formatCurrency(personalBalance)}</Text>
              <Text style={styles.summaryNoteSoftDark}>
                {personalAccounts.length === 1
                  ? '1 conta pessoal'
                  : `${personalAccounts.length} contas pessoais`}
              </Text>
            </View>
          </View>

          {/* Avisos de feedback ou erro da API */}
          {feedback && (
            <View
              style={[
                styles.banner,
                feedback.type === 'success' ? styles.bannerSuccess : styles.bannerError,
              ]}
              accessibilityRole="alert"
            >
              <Text
                style={[
                  styles.bannerText,
                  feedback.type === 'success'
                    ? styles.bannerTextSuccess
                    : styles.bannerTextError,
                ]}
              >
                {feedback.text}
              </Text>
              <Pressable
                style={styles.bannerClose}
                accessibilityRole="button"
                accessibilityLabel="Fechar aviso"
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

          {error && (
            <View style={[styles.banner, styles.bannerError]} accessibilityRole="alert">
              <Text style={[styles.bannerText, styles.bannerTextError]}>{error}</Text>
              <Pressable
                style={styles.retryButton}
                accessibilityRole="button"
                onPress={() => {
                  void reloadAccounts();
                }}
              >
                <Text style={styles.retryButtonText}>Tentar novamente</Text>
              </Pressable>
            </View>
          )}

          {/* Barra de busca e filtro de contexto */}
          {accounts.length > 0 && (
            <View style={styles.toolbar}>
              <View style={[styles.toolbarFilters, isMenuInline && styles.toolbarFiltersCompact]}>
                <TextInput
                  style={[styles.searchInput, isMenuInline && styles.searchInputCompact]}
                  placeholder="Buscar por conta, banco, agência ou empresa"
                  placeholderTextColor="rgba(91, 102, 96, 0.8)"
                  accessibilityLabel="Buscar contas financeiras"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />

                <View
                  style={styles.contextFilterGroup}
                  accessibilityRole="radiogroup"
                  accessibilityLabel="Filtrar contas por contexto"
                >
                  {CONTEXT_FILTER_OPTIONS.map((option) => {
                    const isActive = option.value === contextFilter;
                    return (
                      <Pressable
                        key={option.value}
                        style={({ pressed }) => [
                          styles.contextFilterOption,
                          isActive && styles.contextFilterOptionActive,
                          pressed && !isActive && styles.contextFilterOptionPressed,
                        ]}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: isActive }}
                        onPress={() => setContextFilter(option.value)}
                      >
                        <Text
                          style={[
                            styles.contextFilterText,
                            isActive
                              ? styles.contextFilterTextActive
                              : styles.contextFilterTextInactive,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <Text style={styles.countText}>
                Exibindo {filteredAccounts.length} de {accounts.length}{' '}
                {accounts.length === 1 ? 'conta' : 'contas'}
              </Text>
            </View>
          )}

          {/* Listagem / estados */}
          {isLoading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="large" color={BrandColors.darkGreen} />
              <Text style={styles.stateTitle}>Carregando contas...</Text>
              <Text style={styles.stateSubtitle}>
                Aguarde enquanto buscamos suas contas pessoais e empresariais.
              </Text>
            </View>
          ) : accounts.length === 0 ? (
            <View style={styles.stateCard}>
              <View style={styles.emptyIconBadge}>
                <WalletIcon size={28} color={BrandColors.darkGreen} />
              </View>
              <Text style={styles.stateTitle}>Nenhuma conta cadastrada</Text>
              <Text style={styles.stateSubtitle}>
                Cadastre sua primeira conta pessoal ou empresarial para registrar receitas, despesas
                e acompanhar seu saldo em tempo real.
              </Text>
              <Pressable
                style={({ pressed }) => [
                  styles.newAccountButton,
                  pressed && styles.newAccountButtonPressed,
                ]}
                accessibilityRole="button"
                onPress={handleOpenCreate}
              >
                <PlusIcon size={20} color={BrandColors.white} />
                <Text style={styles.newAccountButtonText}>Cadastrar primeira conta</Text>
              </Pressable>
            </View>
          ) : filteredAccounts.length === 0 ? (
            <View style={styles.stateCard}>
              <Text style={styles.stateTitle}>Nenhuma conta encontrada</Text>
              <Text style={styles.stateSubtitle}>
                {searchQuery.trim()
                  ? `Não encontramos contas correspondentes a "${searchQuery.trim()}".`
                  : 'Não há contas cadastradas para o contexto selecionado.'}
              </Text>
              {hasActiveFilters && (
                <Pressable
                  style={({ pressed }) => [
                    styles.clearFilterButton,
                    pressed && styles.clearFilterButtonPressed,
                  ]}
                  accessibilityRole="button"
                  onPress={handleResetFilters}
                >
                  <Text style={styles.clearFilterButtonText}>Limpar filtros</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <View style={styles.cardsGrid}>
              {filteredAccounts.map((account) => (
                <AccountCard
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
      </View>

      <AccountFormModal
        visible={formModalVisible}
        account={editingAccount}
        companies={companies}
        defaultCompanyId={defaultCompanyId}
        onClose={handleCloseFormModal}
        onSubmit={handleSubmitForm}
      />

      <DeleteAccountModal
        visible={deletingAccount !== null}
        account={deletingAccount}
        contextLabel={
          deletingAccount ? getAccountContextLabel(deletingAccount, companies) : ''
        }
        onClose={() => setDeletingAccount(null)}
        onConfirm={handleConfirmDelete}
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
    gap: 24,
  },
  principalCompact: {
    paddingTop: 24,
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
  headerText: {
    flexShrink: 1,
    minWidth: 220,
  },
  title: {
    fontFamily: FontFamily.title,
    fontSize: 30,
    lineHeight: 30 * 1.25,
    color: BrandColors.darkGreen,
  },
  subtitle: {
    marginTop: 3,
    fontFamily: FontFamily.body,
    fontSize: 15,
    color: BrandColors.textSoft,
  },
  headerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 13,
  },
  headerActionsCompact: {
    width: '100%',
  },
  newAccountButton: {
    height: 43,
    paddingHorizontal: 20,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: BrandColors.darkGreen,
  },
  newAccountButtonPressed: {
    backgroundColor: BrandColors.greenHover,
  },
  newAccountButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 15,
    color: BrandColors.white,
  },

  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 19,
  },
  summaryCard: {
    flexGrow: 1,
    flexBasis: 220,
    minWidth: 0,
    minHeight: 112,
    padding: 20,
    borderRadius: 18,
    backgroundColor: BrandColors.white,
    gap: 6,
    justifyContent: 'center',
  },
  summaryCardDark: {
    backgroundColor: BrandColors.darkGreen,
  },
  summaryCardLight: {
    backgroundColor: BrandColors.lightGreen,
  },
  summaryLabel: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  summaryLabelLight: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: 'rgba(232, 234, 229, 0.85)',
  },
  summaryLabelSoftDark: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: 'rgba(14, 42, 32, 0.78)',
  },
  summaryValue: {
    fontFamily: FontFamily.title,
    fontSize: 24,
    lineHeight: 30,
    color: BrandColors.text,
  },
  summaryValueLight: {
    fontFamily: FontFamily.title,
    fontSize: 26,
    lineHeight: 32,
    color: BrandColors.white,
  },
  summaryNote: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  summaryNoteLight: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: 'rgba(232, 234, 229, 0.8)',
  },
  summaryNoteSoftDark: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: 'rgba(14, 42, 32, 0.75)',
  },

  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  bannerSuccess: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  bannerError: {
    backgroundColor: BrandColors.toPayBg,
  },
  bannerText: {
    flex: 1,
    fontFamily: FontFamily.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
  },
  bannerTextSuccess: {
    color: BrandColors.toReceiveText,
  },
  bannerTextError: {
    color: BrandColors.toPayText,
  },
  bannerClose: {
    padding: 4,
  },
  retryButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: BrandColors.white,
  },
  retryButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.toPayText,
  },

  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toolbarFilters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
  },
  toolbarFiltersCompact: {
    width: '100%',
  },
  searchInput: {
    width: 340,
    maxWidth: '100%',
    height: 43,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    borderRadius: 12,
    backgroundColor: BrandColors.white,
    fontFamily: FontFamily.body,
    fontSize: 15,
    color: BrandColors.text,
  },
  searchInputCompact: {
    width: '100%',
  },
  contextFilterGroup: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    padding: 3,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    borderRadius: 12,
    backgroundColor: BrandColors.white,
  },
  contextFilterOption: {
    height: 34,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  contextFilterOptionActive: {
    backgroundColor: BrandColors.darkGreen,
  },
  contextFilterOptionPressed: {
    opacity: 0.8,
  },
  contextFilterText: {
    fontSize: 14,
  },
  contextFilterTextInactive: {
    fontFamily: FontFamily.bodyMedium,
    color: BrandColors.textSoft,
  },
  contextFilterTextActive: {
    fontFamily: FontFamily.bodyBold,
    color: BrandColors.white,
  },
  countText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: BrandColors.textSoft,
  },

  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 19,
  },

  stateCard: {
    borderRadius: 20,
    paddingVertical: 44,
    paddingHorizontal: 24,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
    gap: 12,
  },
  emptyIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: BrandColors.toReceiveBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: {
    fontFamily: FontFamily.title,
    fontSize: 20,
    color: BrandColors.darkGreen,
    textAlign: 'center',
  },
  stateSubtitle: {
    maxWidth: 440,
    fontFamily: FontFamily.body,
    fontSize: 14,
    lineHeight: 20,
    color: BrandColors.textSoft,
    textAlign: 'center',
  },
  clearFilterButton: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearFilterButtonPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  clearFilterButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.darkGreen,
  },
});
