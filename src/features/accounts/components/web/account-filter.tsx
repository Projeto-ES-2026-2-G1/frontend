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
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  FilterIcon,
  WalletIcon,
} from './icons';

export interface AccountFilterProps {
  /** `null` representa "Todas as contas". */
  value: string | null;
  onChange: (accountId: string | null) => void;
  /** Lista opcional de contas (para reuso em #56 ou testes isolados). */
  accounts?: BankAccount[];
  /** Filtra as opções exibidas pelo contexto ativo. */
  context?: AccountContext | AccountContextFilter;
  /** Filtra contas empresariais por empresa específica quando informado. */
  companyId?: string | null;
  allLabel?: string;
  fullWidth?: boolean;
  compact?: boolean;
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
 * Filtro reutilizável de conta financeira para a barra de filtros do histórico (#56)
 * e visualização de lançamentos no Dashboard.
 */
export function AccountFilter({
  value,
  onChange,
  accounts: accountsProp,
  context,
  companyId,
  allLabel = 'Todas as contas',
  fullWidth = false,
  compact = false,
  disabled = false,
  showManageLink = true,
}: AccountFilterProps) {
  const { accounts: contextAccounts, isLoading } = useAccounts();
  const { companies } = useCompanies();
  const { isOpen, open, close } = useDisclosure(false);

  const sourceAccounts = accountsProp ?? contextAccounts;
  const availableAccounts = useMemo(
    () => filterAccounts(sourceAccounts, context, companyId),
    [sourceAccounts, context, companyId]
  );

  const selectedAccount = useMemo(
    () => (value ? availableAccounts.find((account) => account.id === value) ?? null : null),
    [availableAccounts, value]
  );

  const triggerLabel =
    isLoading && !accountsProp
      ? 'Carregando contas...'
      : selectedAccount
        ? selectedAccount.name
        : allLabel;

  function handleSelect(accountId: string | null) {
    onChange(accountId);
    close();
  }

  function handleOpenManage() {
    close();
    router.push('/contas');
  }

  return (
    <>
      <Pressable
        style={({ pressed }) => [
          styles.trigger,
          compact && styles.triggerCompact,
          fullWidth && styles.triggerFullWidth,
          selectedAccount && styles.triggerActive,
          disabled && styles.triggerDisabled,
          pressed && !disabled && styles.triggerPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Filtrar por conta: ${triggerLabel}`}
        disabled={disabled}
        onPress={open}
      >
        {isLoading && !accountsProp ? (
          <ActivityIndicator size="small" color={BrandColors.darkGreen} />
        ) : (
          <FilterIcon
            size={15}
            color={selectedAccount ? BrandColors.darkGreen : BrandColors.textSoft}
          />
        )}

        <Text
          numberOfLines={1}
          style={[styles.triggerText, selectedAccount && styles.triggerTextActive]}
        >
          {triggerLabel}
        </Text>

        <ChevronDownIcon size={16} color={BrandColors.textSoft} />
      </Pressable>

      <Modal visible={isOpen} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Fechar filtro de contas"
            onPress={close}
          />

          <View style={styles.dialog} accessibilityViewIsModal>
            <View style={styles.dialogHeader}>
              <View style={styles.dialogTitleGroup}>
                <Text style={styles.dialogTitle}>Filtrar por conta</Text>
                <Text style={styles.dialogSubtitle}>
                  Exiba todas as contas ou filtre os lançamentos por uma conta específica.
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
              {/* Opção: Todas as contas */}
              <Pressable
                style={({ pressed }) => [
                  styles.option,
                  value === null && styles.optionSelected,
                  pressed && value !== null && styles.optionPressed,
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected: value === null }}
                onPress={() => handleSelect(null)}
              >
                <View style={[styles.optionIcon, value === null && styles.optionIconSelected]}>
                  <WalletIcon
                    size={16}
                    color={value === null ? BrandColors.white : BrandColors.darkGreen}
                  />
                </View>

                <View style={styles.optionBody}>
                  <Text style={styles.optionName}>{allLabel}</Text>
                  <Text style={styles.optionMeta}>
                    {availableAccounts.length}{' '}
                    {availableAccounts.length === 1 ? 'conta disponível' : 'contas disponíveis'}
                  </Text>
                </View>

                <View style={styles.optionCheckSlot}>
                  {value === null && <CheckIcon size={16} color={BrandColors.darkGreen} />}
                </View>
              </Pressable>

              {availableAccounts.map((account) => {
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
                    <View style={[styles.optionIcon, isSelected && styles.optionIconSelected]}>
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
              })}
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
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    height: 40,
    minWidth: 168,
    maxWidth: 250,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    borderRadius: 11,
    backgroundColor: BrandColors.white,
  },
  triggerCompact: {
    height: 34,
    minWidth: 140,
    paddingHorizontal: 10,
    borderRadius: 9,
  },
  triggerFullWidth: {
    maxWidth: '100%',
    width: '100%',
  },
  triggerActive: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: '#F4F8F2',
  },
  triggerPressed: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: '#F7F9F6',
  },
  triggerDisabled: {
    opacity: 0.6,
  },
  triggerText: {
    flex: 1,
    minWidth: 0,
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  triggerTextActive: {
    fontFamily: FontFamily.bodyBold,
    color: BrandColors.darkGreen,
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
    maxHeight: 340,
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
