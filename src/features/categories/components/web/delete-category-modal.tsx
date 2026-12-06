import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BrandColors, FontFamily } from '@shared';
import {
  getCategoryErrorMessage,
  isCategoryHasTransactionsError,
} from '../../service';
import type { Category } from '../../types';
import {
  categoryHasLinkedTransactions,
  getCategoryContextLabel,
  getCategoryTransactionTypeLabel,
} from '../../validation';
import { AlertTriangleIcon, CloseIcon, TrashIcon } from './icons';

export interface DeleteCategoryModalProps {
  visible: boolean;
  category: Category | null;
  onClose: () => void;
  onConfirm: (category: Category) => Promise<void>;
}

interface DeleteCategoryContentProps {
  category: Category;
  onClose: () => void;
  onConfirm: (category: Category) => Promise<void>;
  onBusyChange: (busy: boolean) => void;
}

function DeleteCategoryContent({
  category,
  onClose,
  onConfirm,
  onBusyChange,
}: DeleteCategoryContentProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [blockedByApi, setBlockedByApi] = useState(false);

  useEffect(() => {
    onBusyChange(isDeleting);
    return () => onBusyChange(false);
  }, [isDeleting, onBusyChange]);

  const isBlocked = categoryHasLinkedTransactions(category) || blockedByApi;
  const isIncome = category.transactionType === 'INCOME';

  async function handleConfirmDelete() {
    if (isBlocked) return;

    setIsDeleting(true);
    setErrorMessage(null);

    try {
      await onConfirm(category);
      onClose();
    } catch (error) {
      if (isCategoryHasTransactionsError(error)) {
        setBlockedByApi(true);
      }
      setErrorMessage(getCategoryErrorMessage(error));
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
                {isBlocked ? 'Exclusão não permitida' : 'Excluir categoria personalizada'}
              </Text>
              <Text style={styles.subtitle}>
                {isBlocked
                  ? 'Esta categoria possui transações associadas.'
                  : 'Confirme se deseja remover esta categoria permanentemente.'}
              </Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.closeButton,
              pressed && styles.closeButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Fechar modal"
            disabled={isDeleting}
            onPress={onClose}
          >
            <CloseIcon size={18} color={BrandColors.textSoft} />
          </Pressable>
        </View>

        {/* Resumo da categoria selecionada */}
        <View style={styles.summaryBox}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryName}>{category.name}</Text>
            <View
              style={[
                styles.typePill,
                isIncome ? styles.typePillIncome : styles.typePillExpense,
              ]}
            >
              <Text
                style={[
                  styles.typePillText,
                  isIncome ? styles.typePillTextIncome : styles.typePillTextExpense,
                ]}
              >
                {getCategoryTransactionTypeLabel(category.transactionType)}
              </Text>
            </View>
          </View>
          <Text style={styles.summaryMeta}>
            Contexto: {getCategoryContextLabel(category.context)} · Categoria personalizada
          </Text>
        </View>

        {isBlocked ? (
          <View style={styles.blockedBox} accessibilityRole="alert">
            <Text style={styles.blockedTitle}>Categoria com transações vinculadas</Text>
            <Text style={styles.blockedText}>
              {errorMessage ??
                (category.transactionsCount > 0
                  ? `Esta categoria possui ${category.transactionsCount} ${
                      category.transactionsCount === 1
                        ? 'transação associada'
                        : 'transações associadas'
                    } e não pode ser excluída. Reclassifique ou remova os lançamentos vinculados antes de excluir esta categoria.`
                  : 'Esta categoria possui transações associadas e não pode ser excluída. Reclassifique ou remova os lançamentos vinculados antes de excluir esta categoria.')}
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.confirmText}>
              Tem certeza que deseja excluir a categoria{' '}
              <Text style={styles.confirmHighlight}>&ldquo;{category.name}&rdquo;</Text>? Ela
              deixará de aparecer nos seletores de lançamento e filtros, e esta ação não poderá ser
              desfeita.
            </Text>

            {errorMessage && (
              <View style={styles.blockedBox} accessibilityRole="alert">
                <Text style={styles.blockedText}>{errorMessage}</Text>
              </View>
            )}
          </>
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
            <Text style={styles.secondaryButtonText}>
              {isBlocked ? 'Entendi' : 'Cancelar'}
            </Text>
          </Pressable>

          {!isBlocked && (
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
              {isDeleting && (
                <ActivityIndicator size="small" color={BrandColors.white} />
              )}
              <Text style={styles.dangerButtonText}>
                {isDeleting ? 'Excluindo...' : 'Excluir categoria'}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

/**
 * Modal de exclusão de categoria personalizada (F4.6), com bloqueio e aviso explicativo
 * quando houver transações associadas.
 */
export function DeleteCategoryModal({
  visible,
  category,
  onClose,
  onConfirm,
}: DeleteCategoryModalProps) {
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
      {visible && category && (
        <DeleteCategoryContent
          key={category.id}
          category={category}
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
    maxWidth: 500,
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
    width: 42,
    height: 42,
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
    lineHeight: 19,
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
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  summaryName: {
    flex: 1,
    fontFamily: FontFamily.title,
    fontSize: 16,
    color: BrandColors.text,
  },
  typePill: {
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  typePillIncome: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  typePillExpense: {
    backgroundColor: BrandColors.toPayBg,
  },
  typePillText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
  },
  typePillTextIncome: {
    color: BrandColors.toReceiveText,
  },
  typePillTextExpense: {
    color: BrandColors.toPayText,
  },
  summaryMeta: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },

  blockedBox: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: BrandColors.toPayBg,
    gap: 6,
  },
  blockedTitle: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.toPayText,
  },
  blockedText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 19,
    color: BrandColors.toPayText,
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
});
