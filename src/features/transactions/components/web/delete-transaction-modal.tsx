import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BrandColors, FontFamily, formatCurrency } from '@shared';
import { CloseIcon, TrashIcon } from '@features/categories/components/web/icons';
import { getTransactionErrorMessage } from '../../service';
import type { FinancialTransaction } from '../../types';
import {
  formatDatePtBr,
  getTransactionContextLabel,
  getTransactionTypeLabel,
} from '../../validation';

export interface DeleteTransactionModalProps {
  visible: boolean;
  transaction: FinancialTransaction | null;
  accountName?: string | null;
  onClose: () => void;
  onConfirm: (transaction: FinancialTransaction) => Promise<void>;
}

interface DeleteTransactionContentProps {
  transaction: FinancialTransaction;
  accountName?: string | null;
  onClose: () => void;
  onConfirm: (transaction: FinancialTransaction) => Promise<void>;
  onBusyChange: (busy: boolean) => void;
}

function DeleteTransactionContent({
  transaction,
  accountName,
  onClose,
  onConfirm,
  onBusyChange,
}: DeleteTransactionContentProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    onBusyChange(isDeleting);
    return () => onBusyChange(false);
  }, [isDeleting, onBusyChange]);

  const isIncome = transaction.type === 'INCOME';

  async function handleConfirmDelete() {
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

  return (
    <View style={styles.backdrop}>
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityLabel="Fechar confirmação de exclusão"
        onPress={() => {
          if (!isDeleting) onClose();
        }}
      />

      <View style={styles.modalCard} accessibilityViewIsModal>
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <View style={styles.warningIconBadge}>
              <TrashIcon size={20} color={BrandColors.toPayText} />
            </View>
            <View style={styles.headerText}>
              <Text style={styles.title}>Excluir lançamento</Text>
              <Text style={styles.subtitle}>
                Confirme se deseja remover este lançamento permanentemente.
              </Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.closeButton,
              pressed && styles.closeButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Fechar"
            disabled={isDeleting}
            onPress={onClose}
          >
            <CloseIcon size={18} color={BrandColors.textSoft} />
          </Pressable>
        </View>

        <View style={styles.summaryBox}>
          <View style={styles.summaryTopRow}>
            <Text style={styles.summaryDescription}>
              {transaction.description}
            </Text>
            <Text
              style={[
                styles.summaryAmount,
                isIncome ? styles.incomeText : styles.expenseText,
              ]}
            >
              {`${isIncome ? '+' : '-'} ${formatCurrency(transaction.amount)}`}
            </Text>
          </View>

          <Text style={styles.summaryMeta}>
            {[
              getTransactionTypeLabel(transaction.type),
              getTransactionContextLabel(transaction.context),
              transaction.category,
              formatDatePtBr(transaction.date),
              accountName ?? null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>

        <Text style={styles.noticeText}>
          Esta ação não pode ser desfeita. O saldo da conta vinculada será
          recalculado automaticamente após a exclusão.
        </Text>

        {errorMessage && (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorBannerText}>{errorMessage}</Text>
          </View>
        )}

        <View style={styles.footer}>
          <Pressable
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.secondaryButtonPressed,
            ]}
            accessibilityRole="button"
            disabled={isDeleting}
            onPress={onClose}
          >
            <Text style={styles.secondaryButtonText}>Cancelar</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.dangerButton,
              pressed && !isDeleting && styles.dangerButtonPressed,
              isDeleting && styles.dangerButtonDisabled,
            ]}
            accessibilityRole="button"
            disabled={isDeleting}
            onPress={handleConfirmDelete}
          >
            {isDeleting && (
              <ActivityIndicator size="small" color={BrandColors.white} />
            )}
            <Text style={styles.dangerButtonText}>
              {isDeleting ? 'Excluindo...' : 'Excluir lançamento'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/**
 * Modal de confirmação de exclusão de receita ou despesa (`F5.5` / `#56`).
 */
export function DeleteTransactionModal({
  visible,
  transaction,
  accountName,
  onClose,
  onConfirm,
}: DeleteTransactionModalProps) {
  const busyRef = useRef(false);

  const handleBusyChange = useCallback((busy: boolean) => {
    busyRef.current = busy;
  }, []);

  const handleRequestClose = useCallback(() => {
    if (!busyRef.current) {
      onClose();
    }
  }, [onClose]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleRequestClose}
    >
      {visible && transaction && (
        <DeleteTransactionContent
          key={transaction.id}
          transaction={transaction}
          accountName={accountName}
          onClose={onClose}
          onConfirm={onConfirm}
          onBusyChange={handleBusyChange}
        />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 42, 32, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    borderRadius: 22,
    backgroundColor: BrandColors.white,
    padding: 24,
    gap: 16,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  warningIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: BrandColors.toPayBg,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerText: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontFamily: FontFamily.title,
    fontSize: 20,
    color: BrandColors.text,
  },
  subtitle: {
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

  summaryBox: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#F7F8F6',
    borderWidth: 1,
    borderColor: BrandColors.lightGray,
    gap: 6,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  summaryDescription: {
    flex: 1,
    minWidth: 0,
    fontFamily: FontFamily.bodyBold,
    fontSize: 15,
    color: BrandColors.text,
  },
  summaryAmount: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 15,
  },
  incomeText: {
    color: BrandColors.toReceiveText,
  },
  expenseText: {
    color: BrandColors.toPayText,
  },
  summaryMeta: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: BrandColors.textSoft,
  },

  noticeText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 19,
    color: BrandColors.textSoft,
  },

  errorBanner: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: BrandColors.toPayBg,
  },
  errorBannerText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: BrandColors.toPayText,
  },

  footer: {
    paddingTop: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 10,
  },
  secondaryButton: {
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.white,
  },
  secondaryButtonPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  secondaryButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  dangerButton: {
    height: 42,
    paddingHorizontal: 20,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: BrandColors.toPayText,
  },
  dangerButtonPressed: {
    opacity: 0.9,
  },
  dangerButtonDisabled: {
    opacity: 0.7,
  },
  dangerButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.white,
  },
});
