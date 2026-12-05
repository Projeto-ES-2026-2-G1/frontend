import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BrandColors, FontFamily, formatCurrency } from '@shared';
import type { WebDashboardMonthlyFlowItem } from '../../service/dashboard.service';

const MONTH_LABELS = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

const MAX_BAR_HEIGHT = 124;

function buildFallbackMonths(): WebDashboardMonthlyFlowItem[] {
  const now = new Date();
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return {
      month,
      label: MONTH_LABELS[date.getMonth()],
      income: 0,
      expense: 0,
    };
  });
}

export interface CashFlowChartProps {
  data?: WebDashboardMonthlyFlowItem[];
}

/**
 * Cartão "Fluxo de caixa" (`.cartao` + `.grafico` no dashboard.css):
 * pares de barras por mês (altura mínima 3px quando zerado).
 */
export function CashFlowChart({ data }: CashFlowChartProps) {
  const bars = useMemo(
    () => (data && data.length > 0 ? data : buildFallbackMonths()),
    [data]
  );

  const maxValue = useMemo(
    () =>
      bars.reduce(
        (max, item) => Math.max(max, item.income, item.expense),
        0
      ),
    [bars]
  );

  const hasAnyMovement = maxValue > 0;

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.title}>Fluxo de caixa</Text>

        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.swatch, styles.swatchRevenue]} />
            <Text style={styles.legendText}>Receitas</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.swatch, styles.swatchExpense]} />
            <Text style={styles.legendText}>Despesas</Text>
          </View>
        </View>
      </View>

      <View
        accessibilityRole="image"
        accessibilityLabel={
          hasAnyMovement
            ? 'Gráfico de receitas e despesas dos últimos 6 meses'
            : 'Receitas e despesas dos últimos meses, ainda sem movimentações'
        }
        style={styles.chart}
      >
        {bars.map(({ month, label, income, expense }) => {
          const incomeHeight =
            hasAnyMovement && income > 0
              ? Math.max(6, Math.round((income / maxValue) * MAX_BAR_HEIGHT))
              : 3;
          const expenseHeight =
            hasAnyMovement && expense > 0
              ? Math.max(6, Math.round((expense / maxValue) * MAX_BAR_HEIGHT))
              : 3;

          return (
            <View
              key={month}
              style={styles.month}
              accessibilityLabel={`${label}: Receitas ${formatCurrency(income)}, Despesas ${formatCurrency(expense)}`}
            >
              <View style={styles.bars}>
                <View
                  style={[
                    styles.bar,
                    styles.barRevenue,
                    income > 0 && styles.barActive,
                    { height: incomeHeight },
                  ]}
                />
                <View
                  style={[
                    styles.bar,
                    styles.barExpense,
                    expense > 0 && styles.barActive,
                    { height: expenseHeight },
                  ]}
                />
              </View>
              <Text style={styles.monthLabel}>{label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // .cartao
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
  legend: {
    flexDirection: 'row',
    gap: 18,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  swatch: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  swatchRevenue: {
    backgroundColor: BrandColors.darkGreen,
  },
  swatchExpense: {
    backgroundColor: BrandColors.lightGreen,
  },

  // .grafico
  chart: {
    marginTop: 46,
    paddingHorizontal: 23,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(201, 206, 198, 0.6)',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    minHeight: 171,
  },
  month: {
    alignItems: 'center',
    gap: 8,
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 5,
  },
  bar: {
    width: 19,
    height: 3,
    opacity: 0.35,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  barActive: {
    opacity: 1,
  },
  barRevenue: {
    backgroundColor: BrandColors.darkGreen,
  },
  barExpense: {
    backgroundColor: BrandColors.lightGreen,
  },
  monthLabel: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
});
