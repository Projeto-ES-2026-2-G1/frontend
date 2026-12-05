import React, { useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Card, SegmentedControl } from '@shared/components';
import { colors } from '@shared/constants';
import type { CashFlowPeriod, MonthlyCashFlow } from '../../types/overview';

const CHART_H = 110;
const COL_W = 60;
const BAR_W = 16;

const PERIOD_OPTIONS: { key: CashFlowPeriod; label: string }[] = [
  { key: 3, label: '3 meses' },
  { key: 6, label: '6 meses' },
  { key: 12, label: '12 meses' },
];

type CashFlowCardProps = {
  data: MonthlyCashFlow[];
  period: CashFlowPeriod;
  onPeriodChange: (period: CashFlowPeriod) => void;
  style?: StyleProp<ViewStyle>;
};

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

export function CashFlowCard({
  data,
  period,
  onPeriodChange,
  style,
}: CashFlowCardProps) {
  const scrollRef = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);

  const peak = Math.max(0, ...data.flatMap((c) => [c.income, c.expense]));
  const hasData = peak > 0;
  const barHeight = (value: number) =>
    Math.max(3, hasData ? (value / peak) * CHART_H : 0);

  const colW = Math.max(
    COL_W,
    width > 0 ? Math.floor(width / data.length) : 0,
  );

  return (
    <Card style={style}>
      <View style={styles.header}>
        <Text style={styles.title}>Fluxo de caixa</Text>
        <View style={styles.legend}>
          <Legend color={colors.primary} label="Receitas" />
          <Legend color={colors.primarySoft} label="Despesas" />
        </View>
      </View>

      <View style={styles.periodRow}>
        <SegmentedControl
          size="sm"
          tone="card"
          options={PERIOD_OPTIONS}
          value={period}
          onChange={onPeriodChange}
        />
      </View>

      <View
        accessibilityRole="image"
        accessibilityLabel={
          hasData
            ? `Receitas e despesas dos últimos ${period} meses`
            : `Receitas e despesas dos últimos ${period} meses, ainda sem movimentações`
        }
      >
        <ScrollView
          ref={scrollRef}
          horizontal
          nestedScrollEnabled
          style={styles.chart}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          onContentSizeChange={() =>
            scrollRef.current?.scrollToEnd({ animated: false })
          }
        >
          {data.map((c) => (
            <View key={c.label} style={[styles.column, { width: colW }]}>
              <View style={styles.bars}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: barHeight(c.income),
                      backgroundColor: colors.primary,
                      opacity: hasData ? 1 : 0.35,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.bar,
                    {
                      height: barHeight(c.expense),
                      backgroundColor: colors.primarySoft,
                      opacity: hasData ? 1 : 0.35,
                    },
                  ]}
                />
              </View>
              <Text style={styles.label}>{c.label}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 14, fontWeight: '700', color: colors.primary },
  legend: { flexDirection: 'row', alignItems: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', marginLeft: 8 },
  swatch: { width: 7, height: 7, marginRight: 4 },
  legendText: { fontSize: 9, color: colors.textMuted },
  periodRow: { marginTop: 12 },
  chart: { marginTop: 16 },
  column: { alignItems: 'center' },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: CHART_H,
    gap: 4,
  },
  bar: { width: BAR_W, borderRadius: 2 },
  label: { fontSize: 9, color: colors.textMuted, marginTop: 8 },
});