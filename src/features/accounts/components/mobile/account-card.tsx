import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { PrimaryButton } from '@shared/components';
import { colors, FontFamily, radius, shadow } from '@shared/constants';
import { formatCurrency } from '@shared/utils';
import type { BankAccount } from '../../types';
import {
  accountHasLinkedTransactions,
  formatBankDetails,
} from '../../validation';

export interface AccountCardMobileProps {
  account: BankAccount;
  contextLabel: string;
  onEdit: (account: BankAccount) => void;
  onDelete: (account: BankAccount) => void;
}

export function AccountCardMobile({
  account,
  contextLabel,
  onEdit,
  onDelete,
}: AccountCardMobileProps) {
  const isCompany = account.context === 'COMPANY';
  const isNegative = account.currentBalance < 0;
  const hasLinked = accountHasLinkedTransactions(account);
  const bankDetails = formatBankDetails(account);

  const linkedLabel =
    account.transactionsCount > 0
      ? `${account.transactionsCount} ${
          account.transactionsCount === 1 ? 'lançamento' : 'lançamentos'
        }`
      : 'Com lançamentos';

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View
          style={[
            styles.iconWrap,
            isCompany ? styles.iconCompany : styles.iconPersonal,
          ]}
        >
          <Feather
            name={account.financialInstitution ? 'credit-card' : 'dollar-sign'}
            size={20}
            color={isCompany ? colors.surface : colors.primary}
          />
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.name} numberOfLines={2}>
            {account.name}
          </Text>
          <View style={styles.badges}>
            <View
              style={[
                styles.contextBadge,
                isCompany && styles.contextBadgeCompany,
              ]}
            >
              <Feather
                name={isCompany ? 'briefcase' : 'user'}
                size={11}
                color={colors.primary}
              />
              <Text style={styles.contextBadgeText} numberOfLines={1}>
                {contextLabel}
              </Text>
            </View>

            {hasLinked ? (
              <View style={styles.linkedBadge}>
                <Feather name="link-2" size={11} color="#92400E" />
                <Text style={styles.linkedBadgeText}>{linkedLabel}</Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.balanceRow}>
        <View style={styles.balanceMain}>
          <Text style={styles.balanceLabel}>Saldo atual</Text>
          <Text
            style={[
              styles.balanceValue,
              isNegative && styles.balanceValueNegative,
            ]}
          >
            {formatCurrency(account.currentBalance)}
          </Text>
        </View>

        <View style={styles.balanceInitial}>
          <Text style={styles.balanceLabel}>Saldo inicial</Text>
          <Text style={styles.initialValue}>
            {formatCurrency(account.initialBalance)}
          </Text>
        </View>
      </View>

      {account.financialInstitution || bankDetails ? (
        <View style={styles.details}>
          {account.financialInstitution ? (
            <View style={styles.detailRow}>
              <Feather name="home" size={13} color={colors.textMuted} />
              <Text style={styles.detailLabel}>Instituição:</Text>
              <Text style={styles.detailValue} numberOfLines={1}>
                {account.financialInstitution}
              </Text>
            </View>
          ) : null}

          {bankDetails ? (
            <View style={styles.detailRow}>
              <Feather name="hash" size={13} color={colors.textMuted} />
              <Text style={styles.detailLabel}>Dados:</Text>
              <Text style={styles.detailValue} numberOfLines={1}>
                {bankDetails}
              </Text>
            </View>
          ) : null}
        </View>
      ) : (
        <Text style={styles.noDetails}>
          Nenhum dado bancário opcional informado.
        </Text>
      )}

      <View style={styles.actions}>
        <PrimaryButton
          title="Editar"
          variant="outline"
          size="sm"
          icon="edit-2"
          onPress={() => onEdit(account)}
          style={styles.actionButton}
        />
        <PrimaryButton
          title="Excluir"
          variant="danger-outline"
          size="sm"
          icon="trash-2"
          onPress={() => onDelete(account)}
          style={styles.actionButton}
        />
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
    padding: 16,
    gap: 14,
    ...shadow,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCompany: {
    backgroundColor: colors.primary,
  },
  iconPersonal: {
    backgroundColor: colors.primaryTint,
  },
  titleBlock: {
    flex: 1,
    gap: 6,
  },
  name: {
    fontFamily: FontFamily.title,
    fontSize: 17,
    color: colors.text,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  contextBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.track,
    maxWidth: '100%',
  },
  contextBadgeCompany: {
    backgroundColor: colors.primaryTint,
  },
  contextBadgeText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
    color: colors.primary,
    flexShrink: 1,
  },
  linkedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#FEF3C7',
  },
  linkedBadgeText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
    color: '#92400E',
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.track,
  },
  balanceMain: {
    flex: 1,
    gap: 2,
  },
  balanceInitial: {
    alignItems: 'flex-end',
    gap: 2,
  },
  balanceLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 11,
    color: colors.textMuted,
  },
  balanceValue: {
    fontFamily: FontFamily.title,
    fontSize: 19,
    color: colors.primary,
  },
  balanceValueNegative: {
    color: colors.danger,
  },
  initialValue: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: colors.text,
  },
  details: {
    gap: 6,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.textMuted,
  },
  detailValue: {
    flex: 1,
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.text,
  },
  noDetails: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  actionButton: {
    flex: 1,
  },
});
