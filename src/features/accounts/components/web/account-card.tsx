import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BrandColors, FontFamily, formatCurrency } from '@shared';
import type { BankAccount } from '../../types';
import { accountHasLinkedTransactions } from '../../validation';
import {
  AlertTriangleIcon,
  BankIcon,
  BuildingIcon,
  EditIcon,
  TrashIcon,
  UserIcon,
  WalletIcon,
} from './icons';

export interface AccountCardProps {
  account: BankAccount;
  /** Rótulo do contexto ("Pessoal" ou nome da empresa vinculada). */
  contextLabel: string;
  onEdit: (account: BankAccount) => void;
  onDelete: (account: BankAccount) => void;
}

interface DetailItem {
  label: string;
  value: string;
}

/**
 * Cartão individual da listagem de contas financeiras na rota `/contas` (Página 5).
 */
export function AccountCard({ account, contextLabel, onEdit, onDelete }: AccountCardProps) {
  const isCompany = account.context === 'COMPANY';
  const isNegative = account.currentBalance < 0;
  const hasLinkedTransactions = accountHasLinkedTransactions(account);

  const bankDetails: DetailItem[] = [];
  if (account.financialInstitution) {
    bankDetails.push({ label: 'Instituição financeira', value: account.financialInstitution });
  }
  if (account.agency) {
    bankDetails.push({ label: 'Agência', value: account.agency });
  }
  if (account.accountNumber) {
    bankDetails.push({ label: 'Número da conta', value: account.accountNumber });
  }

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={[styles.iconBadge, isCompany ? styles.iconBadgeCompany : styles.iconBadgePersonal]}>
          {account.financialInstitution ? (
            <BankIcon size={22} color={isCompany ? BrandColors.white : BrandColors.darkGreen} />
          ) : (
            <WalletIcon size={22} color={isCompany ? BrandColors.white : BrandColors.darkGreen} />
          )}
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.name}>{account.name}</Text>

          <View style={styles.badgesRow}>
            <View
              style={[
                styles.contextBadge,
                isCompany ? styles.contextBadgeCompany : styles.contextBadgePersonal,
              ]}
            >
              {isCompany ? (
                <BuildingIcon size={12} color={BrandColors.white} />
              ) : (
                <UserIcon size={12} color={BrandColors.toReceiveText} />
              )}
              <Text
                numberOfLines={1}
                style={[
                  styles.contextBadgeText,
                  isCompany ? styles.contextBadgeTextCompany : styles.contextBadgeTextPersonal,
                ]}
              >
                {contextLabel}
              </Text>
            </View>

            {hasLinkedTransactions && (
              <View style={styles.linkedBadge}>
                <AlertTriangleIcon size={11} color={BrandColors.toPayText} />
                <Text style={styles.linkedBadgeText}>
                  {account.transactionsCount > 0
                    ? `${account.transactionsCount} ${
                        account.transactionsCount === 1 ? 'lançamento' : 'lançamentos'
                      }`
                    : 'Com lançamentos'}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Saldo atual em destaque */}
      <View style={styles.balanceBox}>
        <View style={styles.balanceMain}>
          <Text style={styles.balanceLabel}>Saldo atual</Text>
          <Text style={[styles.balanceValue, isNegative && styles.balanceValueNegative]}>
            {formatCurrency(account.currentBalance)}
          </Text>
        </View>

        <View style={styles.balanceSecondary}>
          <Text style={styles.initialBalanceLabel}>Saldo inicial</Text>
          <Text style={styles.initialBalanceValue}>
            {formatCurrency(account.initialBalance)}
          </Text>
        </View>
      </View>

      {/* Dados bancários opcionais */}
      {bankDetails.length > 0 ? (
        <View style={styles.detailsGrid}>
          {bankDetails.map((item) => (
            <View key={item.label} style={styles.detailCell}>
              <Text style={styles.detailLabel}>{item.label}</Text>
              <Text style={styles.detailValue}>{item.value}</Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.noDetailsText}>
          Dados bancários opcionais não informados. Clique em editar para adicionar banco, agência
          ou número da conta.
        </Text>
      )}

      <View style={styles.actions}>
        <Pressable
          style={({ pressed }) => [
            styles.actionButton,
            pressed && styles.actionButtonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Editar conta ${account.name}`}
          onPress={() => onEdit(account)}
        >
          <EditIcon size={15} color={BrandColors.darkGreen} />
          <Text style={styles.actionButtonText}>Editar</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.actionButton,
            styles.deleteButton,
            pressed && styles.deleteButtonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Excluir conta ${account.name}`}
          onPress={() => onDelete(account)}
        >
          <TrashIcon size={15} color={BrandColors.toPayText} />
          <Text style={styles.deleteButtonText}>Excluir</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexBasis: 340,
    minWidth: 0,
    borderRadius: 20,
    padding: 22,
    gap: 16,
    backgroundColor: BrandColors.white,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  iconBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconBadgeCompany: {
    backgroundColor: BrandColors.darkGreen,
  },
  iconBadgePersonal: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  name: {
    fontFamily: FontFamily.title,
    fontSize: 19,
    lineHeight: 24,
    color: BrandColors.text,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  contextBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    maxWidth: '100%',
  },
  contextBadgeCompany: {
    backgroundColor: BrandColors.darkGreen,
  },
  contextBadgePersonal: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  contextBadgeText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
    flexShrink: 1,
  },
  contextBadgeTextCompany: {
    color: BrandColors.white,
  },
  contextBadgeTextPersonal: {
    color: BrandColors.toReceiveText,
  },
  linkedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: BrandColors.toPayBg,
  },
  linkedBadgeText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
    color: BrandColors.toPayText,
  },

  balanceBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: '#F5F7F4',
  },
  balanceMain: {
    gap: 3,
  },
  balanceLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  balanceValue: {
    fontFamily: FontFamily.title,
    fontSize: 24,
    lineHeight: 29,
    color: BrandColors.darkGreen,
  },
  balanceValueNegative: {
    color: BrandColors.toPayText,
  },
  balanceSecondary: {
    alignItems: 'flex-end',
    gap: 2,
  },
  initialBalanceLabel: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    color: BrandColors.textSoft,
  },
  initialBalanceValue: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.text,
  },

  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: BrandColors.lightGray,
  },
  detailCell: {
    flexGrow: 1,
    flexBasis: 140,
    minWidth: 0,
    gap: 2,
  },
  detailLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  detailValue: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  noDetailsText: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: BrandColors.lightGray,
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 18,
    color: BrandColors.textSoft,
  },

  actions: {
    marginTop: 'auto',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: BrandColors.lightGray,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionButton: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: BrandColors.white,
  },
  actionButtonPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  actionButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.darkGreen,
  },
  deleteButton: {
    borderColor: 'rgba(140, 43, 43, 0.28)',
    backgroundColor: '#FCF6F5',
  },
  deleteButtonPressed: {
    backgroundColor: BrandColors.toPayBg,
  },
  deleteButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.toPayText,
  },
});
