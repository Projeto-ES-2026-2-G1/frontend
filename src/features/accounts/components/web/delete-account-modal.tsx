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
import type { BankAccount } from '../../types';
import { getAccountErrorMessage, isAccountHasTransactionsError } from '../../service';
import { accountHasLinkedTransactions } from '../../validation';
import { AlertTriangleIcon, CloseIcon, TrashIcon } from './icons';

export interface DeleteAccountModalProps {
  visible: boolean;
  account: BankAccount | null;
  contextLabel: string;
  onClose: () => void;
  onConfirm: (account: BankAccount) => Promise<void>;
}

interface DeleteAccountContentProps {
  account: BankAccount;
  contextLabel: string;
  onClose: () => void;
  onConfirm: (account: BankAccount) => Promise<void>;
  onBusyChange: (busy: boolean) => void;
}

function DeleteAccountContent({
  account,
  contextLabel,
  onClose,
  onConfirm,
  onBusyChange,
}: DeleteAccountContentProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [blockedByApi, setBlockedByApi] = useState(false);

  useEffect(() => {
    onBusyChange(isDeleting);
    return () => onBusyChange(false);
  }, [isDeleting, onBusyChange]);

  const isBlocked = accountHasLinkedTransactions(account) || blockedByApi;

  async function handleConfirmDelete() {
    if (isBlocked) return;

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
              {isBlocked ? (
                <AlertTriangleIcon size={20} color={BrandColors.toPayText} />
              ) : (
                <TrashIcon size={20} color={BrandColors.toPayText} />
              )}
            </View>
            <View style={styles.headerText}>
              <Text style={styles.title}>
                {isBlocked ? 'Exclusão não permitida' : 'Excluir conta financeira'}
              </Text>
              <Text style={styles.subtitle}>
                {isBlocked
                  ? 'Esta conta possui movimentações associadas.'
                  : 'Confirme se deseja remover esta conta permanentemente.'}
              </Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [styles.closeButton, pressed && styles.closeButtonPressed]}
            accessibilityRole="button"
            accessibilityLabel="Fechar modal"
            disabled={isDeleting}
            onPress={onClose}
          >
            <CloseIcon size={18} color={BrandColors.textSoft} />
          </Pressable>
        </View>

        {/* Resumo da conta selecionada */}
        <View style={styles.accountSummary}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryAccountName}>{account.name}</Text>
            <Text style={styles.summaryBalance}>{formatCurrency(account.currentBalance)}</Text>
          </View>
          <Text style={styles.summaryMeta}>
            {[contextLabel, account.financialInstitution].filter(Boolean).join(' · ')}
          </Text>
        </View>

        {isBlocked ? (
          <View style={styles.blockedBox} accessibilityRole="alert">
            <Text style={styles.blockedTitle}>Conta com transações vinculadas</Text>
            <Text style={styles.blockedText}>
              {errorMessage ??
                (account.transactionsCount > 0
                  ? `Esta conta possui ${account.transactionsCount} ${
                      account.transactionsCount === 1
                        ? 'transação vinculada'
                        : 'transações vinculadas'
                    } e não pode ser excluída. Para manter o histórico financeiro íntegro, exclua ou mova os lançamentos antes de remover a conta.`
                  : 'Esta conta possui transações vinculadas e não pode ser excluída. Para manter o histórico financeiro íntegro, exclua ou mova os lançamentos antes de remover a conta.')}
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.confirmText}>
              Tem certeza que deseja excluir a conta{' '}
              <Text style={styles.confirmHighlight}>&ldquo;{account.name}&rdquo;</Text>? Esta ação
              não poderá ser desfeita.
            </Text>

            {errorMessage && (
              <View style={styles.blockedBox} accessibilityRole="alert">
                <Text style={styles.blockedText}>{errorMessage}</Text>
              </View>
            )}
          </>
        )}

        <View style={styles.footer}>
          {isBlocked ? (
            <Pressable
              style={({ pressed }) => [
                styles.primaryNeutralButton,
                pressed && styles.primaryNeutralButtonPressed,
              ]}
              accessibilityRole="button"
              onPress={onClose}
            >
              <Text style={styles.primaryNeutralButtonText}>Entendi</Text>
            </Pressable>
          ) : (
            <>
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
                onPress={() => {
                  void handleConfirmDelete();
                }}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color={BrandColors.white} />
                ) : (
                  <TrashIcon size={16} color={BrandColors.white} />
                )}
                <Text style={styles.dangerButtonText}>
                  {isDeleting ? 'Excluindo...' : 'Excluir conta'}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

/**
 * Modal de confirmação de exclusão de conta (F4.4) com bloqueio e aviso explicativo
 * quando há lançamentos vinculados à conta.
 */
export function DeleteAccountModal({
  visible,
  account,
  contextLabel,
  onClose,
  onConfirm,
}: DeleteAccountModalProps) {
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
      {visible && account && (
        <DeleteAccountContent
          key={account.id}
          account={account}
          contextLabel={contextLabel}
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
    gap: 18,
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

  accountSummary: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#F5F7F4',
    gap: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  summaryAccountName: {
    flex: 1,
    fontFamily: FontFamily.bodyBold,
    fontSize: 15,
    color: BrandColors.text,
  },
  summaryBalance: {
    fontFamily: FontFamily.title,
    fontSize: 15,
    color: BrandColors.darkGreen,
  },
  summaryMeta: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: BrandColors.textSoft,
  },

  confirmText: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    lineHeight: 21,
    color: BrandColors.textSoft,
  },
  confirmHighlight: {
    fontFamily: FontFamily.bodyBold,
    color: BrandColors.text,
  },

  blockedBox: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: BrandColors.toPayBg,
    gap: 5,
  },
  blockedTitle: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.toPayText,
  },
  blockedText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    lineHeight: 19,
    color: BrandColors.toPayText,
  },

  footer: {
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: BrandColors.lightGray,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 10,
  },
  secondaryButton: {
    height: 44,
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
    height: 44,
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
  primaryNeutralButton: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.darkGreen,
  },
  primaryNeutralButtonPressed: {
    backgroundColor: BrandColors.greenHover,
  },
  primaryNeutralButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.white,
  },
});
