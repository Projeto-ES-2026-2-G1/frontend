import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ConfirmDeleteSheet } from '@shared/components';
import { colors, FontFamily } from '@shared/constants';
import { formatCurrency } from '@shared/utils';
import { getTransactionErrorMessage } from '../../service';
import type { FinancialTransaction } from '../../types';
import {
  formatDatePtBr,
  getTransactionContextLabel,
  getTransactionTypeLabel,
} from '../../validation';

export interface DeleteTransactionSheetMobileProps {
  visible: boolean;
  transaction: FinancialTransaction | null;
  accountName?: string | null;
  onClose: () => void;
  onConfirm: (transaction: FinancialTransaction) => Promise<void>;
}

export function DeleteTransactionSheetMobile({
  visible,
  transaction,
  accountName,
  onClose,
  onConfirm,
}: DeleteTransactionSheetMobileProps) {
  if (!visible || !transaction) return null;

  return (
    <DeleteTransactionSheetContent
      key={transaction.id}
      transaction={transaction}
      accountName={accountName}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

type DeleteTransactionSheetContentProps = {
  transaction: FinancialTransaction;
  accountName?: string | null;
  onClose: () => void;
  onConfirm: (transaction: FinancialTransaction) => Promise<void>;
};

function DeleteTransactionSheetContent({
  transaction,
  accountName,
  onClose,
  onConfirm,
}: DeleteTransactionSheetContentProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isIncome = transaction.type === 'INCOME';

  async function handleConfirm() {
    if (isDeleting) return;
    setIsDeleting(true);
    setErrorMessage(null);

    try {
      await onConfirm(transaction);
      onClose();
    } catch (error) {
      setErrorMessage(getTransactionErrorMessage(error));
    } finally {
      setIsDeleting(false);
    }
  }

  const meta = [
    getTransactionTypeLabel(transaction.type),
    getTransactionContextLabel(transaction.context),
    transaction.category,
    formatDatePtBr(transaction.date),
    accountName,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <ConfirmDeleteSheet
      visible
      onClose={onClose}
      title="Excluir lançamento"
      message="Esta ação é irreversível e recalcula automaticamente o saldo da conta vinculada."
      isDeleting={isDeleting}
      error={errorMessage}
      confirmLabel="Excluir lançamento"
      onConfirm={() => {
        void handleConfirm();
      }}
      summary={
        <View style={styles.summary}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryTitle} numberOfLines={2}>
              {transaction.description}
            </Text>
            <Text
              style={[
                styles.summaryAmount,
                { color: isIncome ? colors.success : colors.danger },
              ]}
            >
              {isIncome ? '+ ' : '- '}
              {formatCurrency(transaction.amount)}
            </Text>
          </View>
          <Text style={styles.summaryMeta}>{meta}</Text>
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  summaryTitle: {
    flex: 1,
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: colors.text,
  },
  summaryAmount: {
    fontFamily: FontFamily.title,
    fontSize: 15,
  },
  summaryMeta: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textMuted,
  },
});
