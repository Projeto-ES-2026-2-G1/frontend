import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BrandColors, FontFamily, formatCurrency } from '@shared';
import { roundCurrency } from '@features/accounts/validation';
import type { WebDashboardCategoryItem } from '../../service/dashboard.service';
import { EmptyMessage } from './empty-message';

export interface CategoryBreakdownProps {
  items?: WebDashboardCategoryItem[];
  maxItems?: number;
}

interface AggregatedCategoryExpense {
  category: string;
  total: number;
  pct: number;
}

/**
 * Cartão "Despesas por categoria" (`.categorias` no dashboard.css).
 */
export function CategoryBreakdown({
  items = [],
  maxItems = 6,
}: CategoryBreakdownProps) {
  const expensesByCategory = useMemo<AggregatedCategoryExpense[]>(() => {
    const grouped = new Map<string, { category: string; total: number }>();

    for (const item of items) {
      if (item.type !== 'EXPENSE' || item.total <= 0) continue;
      const key = item.category.trim().toLowerCase();
      const existing = grouped.get(key);
      if (existing) {
        existing.total = roundCurrency(existing.total + item.total);
      } else {
        grouped.set(key, { category: item.category, total: roundCurrency(item.total) });
      }
    }

    const sorted = Array.from(grouped.values()).sort((a, b) => b.total - a.total);
    const grandTotal = sorted.reduce((acc, item) => acc + item.total, 0);

    if (grandTotal <= 0) {
      return [];
    }

    return sorted.slice(0, maxItems).map((item) => ({
      category: item.category,
      total: item.total,
      pct: Math.max(1, Math.round((item.total / grandTotal) * 100)),
    }));
  }, [items, maxItems]);

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.title}>Despesas por categoria</Text>

        <Pressable
          style={styles.link}
          accessibilityRole="link"
          onPress={() => router.push('/categorias')}
        >
          {({ pressed }) => (
            <Text style={[styles.linkText, pressed && styles.linkTextPressed]}>
              Gerenciar
            </Text>
          )}
        </Pressable>
      </View>

      <View style={styles.list}>
        {expensesByCategory.length === 0 ? (
          <EmptyMessage>
            As despesas por categoria aparecem aqui conforme você registra suas
            saídas.
          </EmptyMessage>
        ) : (
          expensesByCategory.map((item) => (
            <View key={item.category} style={styles.categoryRow}>
              <View style={styles.categoryTop}>
                <Text numberOfLines={1} style={styles.categoryName}>
                  {item.category}
                </Text>
                <Text style={styles.categoryAmount}>
                  {formatCurrency(item.total)} ({item.pct}%)
                </Text>
              </View>

              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    { width: `${Math.min(100, item.pct)}%` },
                  ]}
                />
              </View>
            </View>
          ))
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
    alignItems: 'center',
    justifyContent: 'space-between',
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
  // .categorias: margin-top 18px e gap 16px.
  list: {
    marginTop: 18,
    gap: 16,
  },
  categoryRow: {
    gap: 7,
  },
  categoryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  categoryName: {
    flex: 1,
    minWidth: 0,
    fontFamily: FontFamily.bodyMedium,
    fontSize: 14,
    color: BrandColors.text,
  },
  categoryAmount: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  track: {
    height: 8,
    borderRadius: 999,
    backgroundColor: BrandColors.lightGray,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: BrandColors.darkGreen,
  },
});
