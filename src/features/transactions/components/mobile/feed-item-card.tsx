import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, FontFamily, radius, shadow } from '@shared/constants';
import { formatCurrency } from '@shared/utils';
import type { AccountTransfer, FinancialTransaction } from '../../types';
import {
  formatDatePtBr,
  getTransactionContextLabel,
  getTransactionTypeLabel,
  getTransferKindLabel,
} from '../../validation';

export type CashFlowFeedEntry =
  | { kind: 'TRANSACTION'; item: FinancialTransaction; sortTimestamp: string }
  | { kind: 'TRANSFER'; item: AccountTransfer; sortTimestamp: string };

export interface FeedItemCardMobileProps {
  entry: CashFlowFeedEntry;
  accountNameMap: Map<string, string>;
  onEditTransaction: (tx: FinancialTransaction) => void;
  onDeleteTransaction: (tx: FinancialTransaction) => void;
  onDeleteTransfer: (transfer: AccountTransfer) => void;
}

export function FeedItemCardMobile({
  entry,
  accountNameMap,
  onEditTransaction,
  onDeleteTransaction,
  onDeleteTransfer,
}: FeedItemCardMobileProps) {
  if (entry.kind === 'TRANSFER') {
    const transfer = entry.item;
    const sourceName =
      accountNameMap.get(transfer.sourceAccountId) ?? 'Conta origem';
    const destName =
      accountNameMap.get(transfer.destinationAccountId) ?? 'Conta destino';
    const isWithdrawal = transfer.direction === 'COMPANY_TO_PERSONAL';

    return (
      <View style={[styles.card, styles.transferCard]}>
        <View style={styles.topRow}>
          <View style={styles.transferIcon}>
            <Feather name="repeat" size={18} color={colors.primary} />
          </View>

          <View style={styles.mainBlock}>
            <View style={styles.titleRow}>
              <Text style={styles.title} numberOfLines={2}>
                {transfer.description || getTransferKindLabel(transfer.direction)}
              </Text>
              <Text style={styles.transferAmount}>
                {formatCurrency(transfer.amount)}
              </Text>
            </View>

            <Text style={styles.metaLine} numberOfLines={1}>
              {sourceName} → {destName}
            </Text>

            <View style={styles.badges}>
              <View style={styles.transferBadge}>
                <Text style={styles.transferBadgeText}>
                  {isWithdrawal ? 'Retirada' : 'Transferência'}
                </Text>
              </View>
              <View style={styles.neutralBadge}>
                <Text style={styles.neutralBadgeText}>
                  {isWithdrawal ? 'PJ → PF' : 'PF → PJ'}
                </Text>
              </View>
              <Text style={styles.dateText}>{formatDatePtBr(transfer.date)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <Text style={styles.categoryHint}>Entre contas</Text>
          <TouchableOpacity
            style={styles.iconBtnDanger}
            onPress={() => onDeleteTransfer(transfer)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Excluir transferência"
          >
            <Feather name="trash-2" size={14} color={colors.danger} />
            <Text style={styles.iconBtnDangerText}>Excluir</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const tx = entry.item;
  const isIncome = tx.type === 'INCOME';
  const accountName = accountNameMap.get(tx.bankAccountId) ?? 'Conta padrão';
  const metaParts = [accountName, tx.paymentMethod].filter(Boolean).join(' · ');

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View
          style={[
            styles.txIcon,
            isIncome ? styles.txIconIncome : styles.txIconExpense,
          ]}
        >
          <Feather
            name={isIncome ? 'arrow-up-right' : 'arrow-down-right'}
            size={18}
            color={isIncome ? colors.success : colors.danger}
          />
        </View>

        <View style={styles.mainBlock}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={2}>
              {tx.description}
            </Text>
            <Text
              style={[
                styles.txAmount,
                { color: isIncome ? colors.success : colors.danger },
              ]}
            >
              {isIncome ? '+ ' : '- '}
              {formatCurrency(tx.amount)}
            </Text>
          </View>

          <Text style={styles.metaLine} numberOfLines={1}>
            {metaParts}
          </Text>

          <View style={styles.badges}>
            <View
              style={[
                styles.typeBadge,
                isIncome ? styles.typeBadgeIncome : styles.typeBadgeExpense,
              ]}
            >
              <Text
                style={[
                  styles.typeBadgeText,
                  isIncome
                    ? styles.typeBadgeTextIncome
                    : styles.typeBadgeTextExpense,
                ]}
              >
                {getTransactionTypeLabel(tx.type)}
              </Text>
            </View>

            <View style={styles.neutralBadge}>
              <Text style={styles.neutralBadgeText}>
                {getTransactionContextLabel(tx.context)}
              </Text>
            </View>

            <View style={styles.categoryBadge}>
              <Text style={styles.categoryBadgeText} numberOfLines={1}>
                {tx.category}
              </Text>
            </View>

            <Text style={styles.dateText}>{formatDatePtBr(tx.date)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => onEditTransaction(tx)}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={`Editar ${tx.description}`}
        >
          <Feather name="edit-2" size={14} color={colors.primary} />
          <Text style={styles.iconBtnText}>Editar</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.iconBtnDanger}
          onPress={() => onDeleteTransaction(tx)}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={`Excluir ${tx.description}`}
        >
          <Feather name="trash-2" size={14} color={colors.danger} />
          <Text style={styles.iconBtnDangerText}>Excluir</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 12,
    ...shadow,
  },
  transferCard: {
    borderColor: colors.primarySoft,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  txIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txIconIncome: {
    backgroundColor: colors.primaryTint,
  },
  txIconExpense: {
    backgroundColor: colors.dangerTint,
  },
  transferIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainBlock: {
    flex: 1,
    gap: 5,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flex: 1,
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: colors.text,
  },
  txAmount: {
    fontFamily: FontFamily.title,
    fontSize: 15,
  },
  transferAmount: {
    fontFamily: FontFamily.title,
    fontSize: 15,
    color: colors.primary,
  },
  metaLine: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  typeBadgeIncome: {
    backgroundColor: colors.primaryTint,
  },
  typeBadgeExpense: {
    backgroundColor: colors.dangerTint,
  },
  typeBadgeText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 10,
  },
  typeBadgeTextIncome: {
    color: colors.success,
  },
  typeBadgeTextExpense: {
    color: colors.danger,
  },
  transferBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.primaryTint,
  },
  transferBadgeText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 10,
    color: colors.primary,
  },
  neutralBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.track,
  },
  neutralBadgeText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 10,
    color: colors.textMuted,
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#EEF2EC',
    maxWidth: 140,
  },
  categoryBadgeText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 10,
    color: colors.text,
  },
  dateText: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    color: colors.textMuted,
    marginLeft: 'auto',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  categoryHint: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    color: colors.textMuted,
    marginRight: 'auto',
  },
  iconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  iconBtnText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.primary,
  },
  iconBtnDanger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    borderColor: '#F2B8B3',
    backgroundColor: colors.dangerTint,
  },
  iconBtnDangerText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.danger,
  },
});
