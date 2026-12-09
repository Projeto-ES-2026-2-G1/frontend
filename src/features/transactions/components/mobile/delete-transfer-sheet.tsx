import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ConfirmDeleteSheet } from '@shared/components';
import { colors, FontFamily } from '@shared/constants';
import { formatCurrency } from '@shared/utils';
import { getTransferErrorMessage } from '../../service';
import type { AccountTransfer } from '../../types';
import {
  formatDatePtBr,
  getTransferDirectionLabel,
  getTransferKindLabel,
} from '../../validation';

export interface DeleteTransferSheetMobileProps {
  visible: boolean;
  transfer: AccountTransfer | null;
  sourceAccountName: string;
  destinationAccountName: string;
  onClose: () => void;
  onConfirm: (transfer: AccountTransfer) => Promise<void>;
}

export function DeleteTransferSheetMobile({
  visible,
  transfer,
  sourceAccountName,
  destinationAccountName,
  onClose,
  onConfirm,
}: DeleteTransferSheetMobileProps) {
  if (!visible || !transfer) return null;

  return (
    <DeleteTransferSheetContent
      key={transfer.id}
      transfer={transfer}
      sourceAccountName={sourceAccountName}
      destinationAccountName={destinationAccountName}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

type DeleteTransferSheetContentProps = {
  transfer: AccountTransfer;
  sourceAccountName: string;
  destinationAccountName: string;
  onClose: () => void;
  onConfirm: (transfer: AccountTransfer) => Promise<void>;
};

function DeleteTransferSheetContent({
  transfer,
  sourceAccountName,
  destinationAccountName,
  onClose,
  onConfirm,
}: DeleteTransferSheetContentProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleConfirm() {
    if (isDeleting) return;
    setIsDeleting(true);
    setErrorMessage(null);

    try {
      await onConfirm(transfer);
      onClose();
    } catch (error) {
      setErrorMessage(getTransferErrorMessage(error));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <ConfirmDeleteSheet
      visible
      onClose={onClose}
      title="Excluir transferência"
      message="Esta ação remove o registro da transferência e estorna a movimentação dos saldos locais quando aplicável."
      isDeleting={isDeleting}
      error={errorMessage}
      confirmLabel="Excluir transferência"
      onConfirm={() => {
        void handleConfirm();
      }}
      summary={
        <View style={styles.summary}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryTitle} numberOfLines={2}>
              {getTransferKindLabel(transfer.direction)} ·{' '}
              {getTransferDirectionLabel(transfer.direction)}
            </Text>
            <Text style={styles.summaryAmount}>
              {formatCurrency(transfer.amount)}
            </Text>
          </View>
          <Text style={styles.summaryMeta}>
            {sourceAccountName} → {destinationAccountName} ·{' '}
            {formatDatePtBr(transfer.date)}
          </Text>
          {transfer.description ? (
            <Text style={styles.summaryDesc}>{transfer.description}</Text>
          ) : null}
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
    fontSize: 13,
    color: colors.primary,
  },
  summaryAmount: {
    fontFamily: FontFamily.title,
    fontSize: 15,
    color: colors.primary,
  },
  summaryMeta: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
  },
  summaryDesc: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.text,
  },
});
