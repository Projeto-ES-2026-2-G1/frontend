import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BrandColors, FontFamily, formatCurrency } from '@shared';
import { AccountFilter } from '@features/accounts/components/web/account-filter';
import { formatDatePtBr } from '@features/transactions/validation';
import type { WebDashboardRecentItem } from '../../service/dashboard.service';
import type { FinancialContext } from '../../types';
import { EmptyMessage } from './empty-message';

export interface TransactionsTableProps {
  /** ≤800px: a coluna "Categoria" é ocultada (media query do site). */
  hideCategoryColumn?: boolean;
  /** Conta selecionada para filtrar lançamentos (integração F4.4 / #56). */
  selectedAccountId?: string | null;
  onChangeAccountId?: (accountId: string | null) => void;
  context?: FinancialContext;
  companyId?: string | null;
  /** Últimos lançamentos exibidos na tabela. */
  transactions?: WebDashboardRecentItem[];
  /** Busca rápida aplicada pelo cabeçalho do Dashboard. */
  searchQuery?: string;
  onPressViewAll?: () => void;
  onSelectTransaction?: (transaction: WebDashboardRecentItem) => void;
}

/**
 * Cartão "Últimos lançamentos" (tabela `.tabela` do dashboard.css).
 */
export function TransactionsTable({
  hideCategoryColumn = false,
  selectedAccountId = null,
  onChangeAccountId,
  context = 'todos',
  companyId = null,
  transactions = [],
  searchQuery = '',
  onPressViewAll,
  onSelectTransaction,
}: TransactionsTableProps) {
  const visibleRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = query
      ? transactions.filter((item) =>
          `${item.description} ${item.category} ${item.context === 'COMPANY' ? 'empresa' : 'pessoal'}`
            .toLowerCase()
            .includes(query)
        )
      : transactions;
    return filtered.slice(0, 8);
  }, [searchQuery, transactions]);

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.title}>Últimos lançamentos</Text>

        <View style={styles.headerRight}>
          {onChangeAccountId && (
            <AccountFilter
              compact
              value={selectedAccountId}
              onChange={onChangeAccountId}
              context={context}
              companyId={companyId}
            />
          )}

          <Pressable
            style={styles.link}
            accessibilityRole="link"
            onPress={() => onPressViewAll?.()}
          >
            {({ pressed }) => (
              <Text style={[styles.linkText, pressed && styles.linkTextPressed]}>
                Ver todos
              </Text>
            )}
          </Pressable>
        </View>
      </View>

      <View style={styles.table}>
        <View style={styles.rowHeader}>
          <Text style={[styles.headerCell, styles.descriptionCol]}>Descrição</Text>
          {!hideCategoryColumn && <Text style={styles.headerCell}>Categoria</Text>}
          <Text style={styles.headerCell}>Data</Text>
          <Text style={[styles.headerCell, styles.headerCellRight]}>Valor</Text>
        </View>

        {visibleRows.length === 0 ? (
          <View style={styles.rowEmpty}>
            <EmptyMessage style={styles.emptyCell}>
              {searchQuery.trim()
                ? 'Nenhum lançamento encontrado para a busca digitada.'
                : 'Nenhum lançamento ainda. Use “Nova movimentação” para começar.'}
            </EmptyMessage>
          </View>
        ) : (
          visibleRows.map((item) => {
            const isIncome = item.type === 'INCOME';
            const formattedValue = `${isIncome ? '+' : '-'} ${formatCurrency(item.amount)}`;

            return (
              <Pressable
                key={`${item.type}-${item.id}`}
                style={({ pressed }) => [
                  styles.dataRow,
                  pressed && onSelectTransaction && styles.dataRowPressed,
                ]}
                accessibilityRole={onSelectTransaction ? 'button' : undefined}
                onPress={() => onSelectTransaction?.(item)}
              >
                <View style={[styles.cellBlock, styles.descriptionCol]}>
                  <Text numberOfLines={1} style={styles.descriptionText}>
                    {item.description}
                  </Text>
                  <Text numberOfLines={1} style={styles.metaText}>
                    {item.context === 'COMPANY' ? 'Empresa' : 'Pessoal'}
                    {hideCategoryColumn ? ` · ${item.category}` : ''}
                  </Text>
                </View>

                {!hideCategoryColumn && (
                  <View style={styles.cellBlock}>
                    <Text numberOfLines={1} style={styles.categoryText}>
                      {item.category}
                    </Text>
                  </View>
                )}

                <View style={styles.cellBlock}>
                  <Text numberOfLines={1} style={styles.dateText}>
                    {formatDatePtBr(item.date)}
                  </Text>
                </View>

                <View style={[styles.cellBlock, styles.amountCell]}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.amountText,
                      isIncome ? styles.incomeText : styles.expenseText,
                    ]}
                  >
                    {formattedValue}
                  </Text>
                </View>
              </Pressable>
            );
          })
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    minWidth: 0,
    borderRadius: 20,
    // padding 21 / horizontal 23 / inferior 23 (`.cartao`).
    padding: 21,
    paddingHorizontal: 23,
    paddingBottom: 23,
    backgroundColor: BrandColors.white,
  },
  cardHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerRight: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    fontFamily: FontFamily.title,
    fontSize: 19,
    lineHeight: 19 * 1.3,
  },
  link: {
    alignSelf: 'flex-start',
  },
  linkText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.darkGreen,
  },
  linkTextPressed: {
    textDecorationLine: 'underline',
  },

  table: {
    width: '100%',
    marginTop: 10,
  },
  rowHeader: {
    flexDirection: 'row',
    paddingTop: 6,
    paddingBottom: 8,
    gap: 8,
  },
  headerCell: {
    flex: 1,
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  descriptionCol: {
    flex: 1.5,
  },
  headerCellRight: {
    textAlign: 'right',
  },
  rowEmpty: {
    height: 44,
    borderTopWidth: 1,
    borderTopColor: BrandColors.lightGray,
    justifyContent: 'center',
  },
  emptyCell: {
    paddingVertical: 0,
    paddingHorizontal: 8,
  },
  dataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 50,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderTopWidth: 1,
    borderTopColor: BrandColors.lightGray,
    borderRadius: 8,
  },
  dataRowPressed: {
    backgroundColor: '#F6F8F5',
  },
  cellBlock: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  descriptionText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 14,
    color: BrandColors.text,
  },
  metaText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  categoryText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: BrandColors.text,
  },
  dateText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  amountCell: {
    alignItems: 'flex-end',
  },
  amountText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
  },
  incomeText: {
    color: BrandColors.toReceiveText,
  },
  expenseText: {
    color: BrandColors.toPayText,
  },
});
