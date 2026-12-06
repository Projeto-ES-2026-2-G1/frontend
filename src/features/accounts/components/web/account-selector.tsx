import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { BrandColors, FontFamily, formatCurrency } from '@shared';
import { useDisclosure } from '@shared/hooks';
import { useCompanies } from '@features/companies/context';
import { useAccounts } from '../../context';
import type { AccountContext, AccountContextFilter, BankAccount } from '../../types';
import { getAccountContextLabel } from '../../validation';
import {
  BankIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  WalletIcon,
} from './icons';

export interface AccountSelectorProps {
  /** ID da conta selecionada. */
  value: string | null;
  onChange: (accountId: string) => void;
  /** Lista opcional de contas (compatível com o contrato extensível de #50). */
  accounts?: BankAccount[];
  /** Filtra automaticamente as contas pelo contexto escolhido no formulário. */
  context?: AccountContext | AccountContextFilter;
  /** Filtra contas empresariais por empresa específica quando informado. */
  companyId?: string | null;
  label?: string;
  placeholder?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  showManageLink?: boolean;
}

function filterAccounts(
  list: BankAccount[],
  context: AccountContext | AccountContextFilter | undefined,
  companyId: string | null | undefined
): BankAccount[] {
  if (!context || context === 'todos') return list;

  if (context === 'PERSONAL' || context === 'pessoal') {
    return list.filter((account) => account.context === 'PERSONAL');
  }

  const companyAccounts = list.filter((account) => account.context === 'COMPANY');
  if (companyId) {
    return companyAccounts.filter(
      (account) => account.companyId === companyId || account.companyId === null
    );
  }
  return companyAccounts;
}

/**
 * Seletor reutilizável de conta financeira para formulários de lançamento (#50).
 * Exibe nome da conta, instituição financeira (quando informada), contexto e saldo atual.
 */
export function AccountSelector({
  value,
  onChange,
  accounts: accountsProp,
  context,
  companyId,
  label = 'Conta financeira',
  placeholder = 'Selecione uma conta',
  error,
  required = false,
  disabled = false,
  showManageLink = true,
}: AccountSelectorProps) {
  const { accounts: contextAccounts, isLoading } = useAccounts();
  const { companies } = useCompanies();
  const { isOpen, open, close } = useDisclosure(false);

  const sourceAccounts = accountsProp ?? contextAccounts;
  const availableAccounts = useMemo(
    () => filterAccounts(sourceAccounts, context, companyId),
    [sourceAccounts, context, companyId]
  );

  const selectedAccount = useMemo(
    () =>
      availableAccounts.find((account) => account.id === value) ??
      sourceAccounts.find((account) => account.id === value) ??
      null,
    [availableAccounts, sourceAccounts, value]
  );

  function handleSelect(accountId: string) {
    onChange(accountId);
    close();
  }

  function handleOpenManage() {
    close();
    router.push('/contas');
  }

  return (
    <View style={styles.fieldGroup}>
      {label ? (
        <Text style={styles.label}>
          {label} {required && <Text style={styles.requiredMark}>*</Text>}
        </Text>
      ) : null}

      <Pressable
        style={({ pressed }) => [
          styles.trigger,
          Boolean(error) && styles.triggerError,
          disabled && styles.triggerDisabled,
          pressed && !disabled && styles.triggerPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={
          selectedAccount
            ? `${label}: ${selectedAccount.name}, saldo ${formatCurrency(
                selectedAccount.currentBalance
              )}`
            : `${label}: ${placeholder}`
        }
        disabled={disabled}
        onPress={open}
      >
        <View style={styles.triggerIcon}>
          {isLoading && !accountsProp ? (
            <ActivityIndicator size="small" color={BrandColors.darkGreen} />
          ) : selectedAccount?.financialInstitution ? (
            <BankIcon size={16} color={BrandColors.darkGreen} />
          ) : (
            <WalletIcon size={16} color={BrandColors.darkGreen} />
          )}
        </View>

        <View style={styles.triggerContent}>
          {selectedAccount ? (
            <>
              <Text numberOfLines={1} style={styles.triggerName}>
                {selectedAccount.name}
              </Text>
              <Text numberOfLines={1} style={styles.triggerMeta}>
                {[
                  getAccountContextLabel(selectedAccount, companies),
                  selectedAccount.financialInstitution,
                  formatCurrency(selectedAccount.currentBalance),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </>
          ) : (
            <Text numberOfLines={1} style={styles.triggerPlaceholder}>
              {isLoading && !accountsProp ? 'Carregando contas...' : placeholder}
            </Text>
          )}
        </View>

        <ChevronDownIcon size={18} color={BrandColors.textSoft} />
      </Pressable>

      {error ? <Text style={styles.fieldError}>{error}</Text> : null}

      <Modal visible={isOpen} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Fechar seletor de conta"
            onPress={close}
          />

          <View style={styles.dialog} accessibilityViewIsModal>
            <View style={styles.dialogHeader}>
              <View style={styles.dialogTitleGroup}>
                <Text style={styles.dialogTitle}>Selecionar conta</Text>
                <Text style={styles.dialogSubtitle}>
                  Escolha em qual conta financeira o lançamento será registrado.
                </Text>
              </View>
              <Pressable
                style={({ pressed }) => [styles.closeButton, pressed && styles.closeButtonPressed]}
                accessibilityRole="button"
                accessibilityLabel="Fechar"
                onPress={close}
              >
                <CloseIcon size={18} color={BrandColors.textSoft} />
              </Pressable>
            </View>

            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator
            >
              {availableAccounts.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyTitle}>Nenhuma conta disponível</Text>
                  <Text style={styles.emptySubtitle}>
                    Cadastre uma conta compatível com este contexto para vinculá-la ao lançamento.
                  </Text>
                </View>
              ) : (
                availableAccounts.map((account) => {
                  const isSelected = account.id === value;
                  const contextLabel = getAccountContextLabel(account, companies);
                  const metaParts = [contextLabel, account.financialInstitution].filter(Boolean);

                  return (
                    <Pressable
                      key={account.id}
                      style={({ pressed }) => [
                        styles.option,
                        isSelected && styles.optionSelected,
                        pressed && !isSelected && styles.optionPressed,
                      ]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => handleSelect(account.id)}
                    >
                      <View
                        style={[
                          styles.optionIcon,
                          isSelected && styles.optionIconSelected,
                        ]}
                      >
                        <WalletIcon
                          size={16}
                          color={isSelected ? BrandColors.white : BrandColors.darkGreen}
                        />
                      </View>

                      <View style={styles.optionBody}>
                        <Text numberOfLines={1} style={styles.optionName}>
                          {account.name}
                        </Text>
                        <Text numberOfLines={1} style={styles.optionMeta}>
                          {metaParts.join(' · ')}
                        </Text>
                      </View>

                      <View style={styles.optionRight}>
                        <Text
                          style={[
                            styles.optionBalance,
                            account.currentBalance < 0 && styles.optionBalanceNegative,
                          ]}
                        >
                          {formatCurrency(account.currentBalance)}
                        </Text>
                        <View style={styles.optionCheckSlot}>
                          {isSelected && <CheckIcon size={16} color={BrandColors.darkGreen} />}
                        </View>
                      </View>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>

            {showManageLink && (
              <View style={styles.dialogFooter}>
                <Pressable
                  style={({ pressed }) => [
                    styles.manageButton,
                    pressed && styles.manageButtonPressed,
                  ]}
                  accessibilityRole="button"
                  onPress={handleOpenManage}
                >
                  <WalletIcon size={16} color={BrandColors.darkGreen} />
                  <Text style={styles.manageButtonText}>Gerenciar contas</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  requiredMark: {
    color: BrandColors.toPayText,
  },
  trigger: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    borderRadius: 12,
    backgroundColor: BrandColors.white,
  },
  triggerPressed: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: '#F7F9F6',
  },
  triggerError: {
    borderColor: BrandColors.toPayText,
  },
  triggerDisabled: {
    opacity: 0.6,
  },
  triggerIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: BrandColors.toReceiveBg,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  triggerContent: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  triggerName: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  triggerMeta: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  triggerPlaceholder: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: BrandColors.textSoft,
  },
  fieldError: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: BrandColors.toPayText,
  },

  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 42, 32, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '80%',
    borderRadius: 20,
    backgroundColor: BrandColors.white,
    padding: 22,
    gap: 16,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  dialogHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  dialogTitleGroup: {
    flex: 1,
    gap: 4,
  },
  dialogTitle: {
    fontFamily: FontFamily.title,
    fontSize: 20,
    color: BrandColors.darkGreen,
  },
  dialogSubtitle: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 18,
    color: BrandColors.textSoft,
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonPressed: {
    backgroundColor: BrandColors.lightGray,
  },

  list: {
    maxHeight: 320,
  },
  listContent: {
    gap: 10,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: BrandColors.lightGray,
    backgroundColor: BrandColors.white,
  },
  optionSelected: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: '#F4F8F2',
  },
  optionPressed: {
    backgroundColor: '#F7F9F6',
  },
  optionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: BrandColors.toReceiveBg,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  optionIconSelected: {
    backgroundColor: BrandColors.darkGreen,
  },
  optionBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  optionName: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  optionMeta: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  optionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  optionBalance: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.darkGreen,
  },
  optionBalanceNegative: {
    color: BrandColors.toPayText,
  },
  optionCheckSlot: {
    width: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyBox: {
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 15,
    color: BrandColors.text,
  },
  emptySubtitle: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    textAlign: 'center',
    color: BrandColors.textSoft,
  },

  dialogFooter: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: BrandColors.lightGray,
  },
  manageButton: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: BrandColors.white,
  },
  manageButtonPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  manageButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.darkGreen,
  },
});
