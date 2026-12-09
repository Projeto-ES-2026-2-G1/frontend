import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ConfirmDeleteSheet } from '@shared/components';
import { colors, FontFamily } from '@shared/constants';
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

export interface DeleteCategorySheetMobileProps {
  visible: boolean;
  category: Category | null;
  onClose: () => void;
  onConfirm: (category: Category) => Promise<void>;
}

export function DeleteCategorySheetMobile({
  visible,
  category,
  onClose,
  onConfirm,
}: DeleteCategorySheetMobileProps) {
  if (!visible || !category) return null;

  return (
    <DeleteCategorySheetContent
      key={category.id}
      category={category}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

type DeleteCategorySheetContentProps = {
  category: Category;
  onClose: () => void;
  onConfirm: (category: Category) => Promise<void>;
};

function DeleteCategorySheetContent({
  category,
  onClose,
  onConfirm,
}: DeleteCategorySheetContentProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [blockedByApi, setBlockedByApi] = useState(false);

  const isBlocked = categoryHasLinkedTransactions(category) || blockedByApi;
  const isIncome = category.transactionType === 'INCOME';

  const defaultBlockedMessage =
    category.transactionsCount > 0
      ? `Esta categoria possui ${category.transactionsCount} ${
          category.transactionsCount === 1
            ? 'lançamento vinculado'
            : 'lançamentos vinculados'
        } e não pode ser excluída. Reclassifique ou remova os lançamentos antes de excluí-la.`
      : 'Esta categoria possui lançamentos vinculados e não pode ser excluída. Reclassifique ou remova os lançamentos antes de excluí-la.';

  async function handleConfirm() {
    if (isBlocked || isDeleting) return;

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
    <ConfirmDeleteSheet
      visible
      onClose={onClose}
      title="Excluir categoria"
      blockedTitle="Exclusão não permitida"
      message={`Tem certeza que deseja excluir a categoria "${category.name}"? Esta ação não poderá ser desfeita.`}
      blockedMessage={errorMessage ?? defaultBlockedMessage}
      blocked={isBlocked}
      isDeleting={isDeleting}
      error={errorMessage}
      confirmLabel="Excluir categoria"
      onConfirm={() => {
        void handleConfirm();
      }}
      summary={
        <View style={styles.summary}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryName} numberOfLines={1}>
              {category.name}
            </Text>
            <View
              style={[
                styles.pill,
                isIncome ? styles.pillIncome : styles.pillExpense,
              ]}
            >
              <Text
                style={[
                  styles.pillText,
                  isIncome ? styles.pillTextIncome : styles.pillTextExpense,
                ]}
              >
                {getCategoryTransactionTypeLabel(category.transactionType)}
              </Text>
            </View>
          </View>
          <Text style={styles.summaryMeta}>
            Contexto: {getCategoryContextLabel(category.context)} · Categoria
            personalizada
          </Text>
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
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillIncome: {
    backgroundColor: colors.primaryTint,
  },
  pillExpense: {
    backgroundColor: colors.dangerTint,
  },
  pillText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
  },
  pillTextIncome: {
    color: colors.success,
  },
  pillTextExpense: {
    color: colors.danger,
  },
  summaryMeta: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
  },
});
