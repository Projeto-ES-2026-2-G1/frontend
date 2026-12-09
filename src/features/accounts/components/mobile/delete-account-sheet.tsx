import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ConfirmDeleteSheet } from '@shared/components';
import { colors, FontFamily } from '@shared/constants';
import { formatCurrency } from '@shared/utils';
import {
  getAccountErrorMessage,
  isAccountHasTransactionsError,
} from '../../service';
import type { BankAccount } from '../../types';
import { accountHasLinkedTransactions } from '../../validation';

export interface DeleteAccountSheetMobileProps {
  visible: boolean;
  account: BankAccount | null;
  contextLabel: string;
  onClose: () => void;
  onConfirm: (account: BankAccount) => Promise<void>;
}

export function DeleteAccountSheetMobile({
  visible,
  account,
  contextLabel,
  onClose,
  onConfirm,
}: DeleteAccountSheetMobileProps) {
  if (!visible || !account) return null;

  return (
    <DeleteAccountSheetContent
      key={account.id}
      account={account}
      contextLabel={contextLabel}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

type DeleteAccountSheetContentProps = {
  account: BankAccount;
  contextLabel: string;
  onClose: () => void;
  onConfirm: (account: BankAccount) => Promise<void>;
};

function DeleteAccountSheetContent({
  account,
  contextLabel,
  onClose,
  onConfirm,
}: DeleteAccountSheetContentProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [blockedByApi, setBlockedByApi] = useState(false);

  const isBlocked = accountHasLinkedTransactions(account) || blockedByApi;

  const defaultBlockedMessage =
    account.transactionsCount > 0
      ? `Esta conta possui ${account.transactionsCount} ${
          account.transactionsCount === 1
            ? 'transação vinculada'
            : 'transações vinculadas'
        } e não pode ser excluída. Remova ou mova os lançamentos antes de excluir a conta.`
      : 'Esta conta possui transações vinculadas e não pode ser excluída. Remova ou mova os lançamentos antes de excluir a conta.';

  async function handleConfirm() {
    if (isBlocked || isDeleting) return;

    setIsDeleting(true);
    setErrorMessage(null);

    try {
      await onConfirm(account);
      onClose();
    } catch (error) {
      if (isAccountHasTransactionsError(error)) {
        setBlockedByApi(true);
      }
      setErrorMessage(getAccountErrorMessage(error));
    } finally {
      setIsDeleting(false);
    }
  }

  const meta = [contextLabel, account.financialInstitution]
    .filter(Boolean)
    .join(' · ');

  return (
    <ConfirmDeleteSheet
      visible
      onClose={onClose}
      title="Excluir conta financeira"
      blockedTitle="Exclusão não permitida"
      message={`Tem certeza que deseja excluir "${account.name}"? Esta ação não poderá ser desfeita.`}
      blockedMessage={errorMessage ?? defaultBlockedMessage}
      blocked={isBlocked}
      isDeleting={isDeleting}
      error={errorMessage}
      confirmLabel="Excluir conta"
      onConfirm={() => {
        void handleConfirm();
      }}
      summary={
        <View style={styles.summary}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryName} numberOfLines={1}>
              {account.name}
            </Text>
            <Text
              style={[
                styles.summaryBalance,
                account.currentBalance < 0 && styles.summaryBalanceNegative,
              ]}
            >
              {formatCurrency(account.currentBalance)}
            </Text>
          </View>
          {meta ? <Text style={styles.summaryMeta}>{meta}</Text> : null}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  summary: {
    gap: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  summaryName: {
    flex: 1,
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: colors.text,
  },
  summaryBalance: {
    fontFamily: FontFamily.title,
    fontSize: 15,
    color: colors.primary,
  },
  summaryBalanceNegative: {
    color: colors.danger,
  },
  summaryMeta: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
  },
});
