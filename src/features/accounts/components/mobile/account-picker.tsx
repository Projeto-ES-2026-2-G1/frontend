import React, { useMemo, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { router } from 'expo-router';
import {
  PickerSheet,
  PickerTrigger,
  type PickerOption,
} from '@shared/components';
import { formatCurrency } from '@shared/utils';
import { useCompanies } from '@features/companies/context';
import { useAccounts } from '../../context';
import type { AccountContext, BankAccount } from '../../types';
import { formatBankDetails, getAccountContextLabel } from '../../validation';

const ALL_ACCOUNTS_SENTINEL = '__ALL_ACCOUNTS__';

export interface AccountPickerMobileProps {
  label: string;
  value: string | null;
  onChange: (accountId: string | null) => void;
  /** Lista explícita; quando omitida, usa `useAccounts()` filtrada por `context`/`companyId`. */
  accounts?: BankAccount[];
  context?: AccountContext | 'ALL';
  companyId?: string | null;
  /** Inclui opção "Todas as contas" (retorna `null`) para uso em filtros. */
  includeAllOption?: boolean;
  allOptionLabel?: string;
  placeholder?: string;
  error?: string;
  helperText?: string;
  disabled?: boolean;
  showManageLink?: boolean;
  onBeforeNavigate?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function AccountPickerMobile({
  label,
  value,
  onChange,
  accounts: explicitAccounts,
  context = 'ALL',
  companyId,
  includeAllOption = false,
  allOptionLabel = 'Todas as contas',
  placeholder = 'Selecionar conta',
  error,
  helperText,
  disabled = false,
  showManageLink = true,
  onBeforeNavigate,
  style,
}: AccountPickerMobileProps) {
  const { accounts: allAccounts, getAccountsByContext } = useAccounts();
  const { companies } = useCompanies();
  const [open, setOpen] = useState(false);

  const availableAccounts = useMemo(() => {
    if (explicitAccounts) return explicitAccounts;
    if (context === 'ALL') return allAccounts;
    return getAccountsByContext(context, companyId ?? null);
  }, [allAccounts, companyId, context, explicitAccounts, getAccountsByContext]);

  const selectedAccount = useMemo(
    () => (value ? availableAccounts.find((a) => a.id === value) ?? null : null),
    [availableAccounts, value]
  );

  const options = useMemo<PickerOption<string>[]>(() => {
    const accountOptions: PickerOption<string>[] = availableAccounts.map(
      (account) => {
        const contextLabel = getAccountContextLabel(account, companies);
        const bankMeta = [
          contextLabel,
          account.financialInstitution,
          formatBankDetails(account),
        ]
          .filter(Boolean)
          .join(' · ');

        return {
          value: account.id,
          label: account.name,
          subtitle: bankMeta || undefined,
          rightText: formatCurrency(account.currentBalance),
          rightTextTone: account.currentBalance < 0 ? 'danger' : 'success',
          icon: account.financialInstitution ? 'credit-card' : 'dollar-sign',
        };
      }
    );

    if (!includeAllOption) return accountOptions;

    return [
      {
        value: ALL_ACCOUNTS_SENTINEL,
        label: allOptionLabel,
        subtitle: 'Considerar todas as contas disponíveis',
        icon: 'layers',
      },
      ...accountOptions,
    ];
  }, [allOptionLabel, availableAccounts, companies, includeAllOption]);

  const valueText = selectedAccount
    ? `${selectedAccount.name} (${formatCurrency(selectedAccount.currentBalance)})`
    : includeAllOption
      ? allOptionLabel
      : null;

  return (
    <>
      <PickerTrigger
        label={label}
        valueText={valueText}
        placeholder={placeholder}
        error={error}
        helperText={helperText}
        icon="credit-card"
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={style}
      />

      <PickerSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={label.replace(/\s*\*$/, '')}
        subtitle="Escolha uma conta financeira."
        options={options}
        selectedValue={
          value ?? (includeAllOption ? ALL_ACCOUNTS_SENTINEL : null)
        }
        onSelect={(selected) =>
          onChange(selected === ALL_ACCOUNTS_SENTINEL ? null : selected)
        }
        searchable={availableAccounts.length > 4}
        searchPlaceholder="Buscar conta ou instituição..."
        emptyMessage="Nenhuma conta disponível para este contexto."
        footerAction={
          showManageLink
            ? {
                label: 'Gerenciar contas',
                icon: 'credit-card',
                onPress: () => {
                  onBeforeNavigate?.();
                  router.push('/contas');
                },
              }
            : undefined
        }
      />
    </>
  );
}
