import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { logOut } from '@features/auth/service';
import { BottomTabBar } from '@features/dashboard';
import { CashFlowCard } from '@features/dashboard/components/mobile/cash-flow-card';
import { CategoriesCard } from '@features/dashboard/components/mobile/categories-card';
import { EntriesCard } from '@features/dashboard/components/mobile/entries-card';
import { createEmptyCashFlow } from '@features/dashboard/service/dashboard.service';
import type {
  CashFlowPeriod,
  OverviewEntry,
} from '@features/dashboard/types/overview';
import { AppDrawer, Card, Logo, LogoText } from '@shared/components';
import { colors, radius, shadow } from '@shared/constants';
import { formatCurrency, formatMonthYear } from '@shared/utils/formatters';
import { useContaCashFlow, useContaDetalhe } from '../../hooks/use-contas';

const H_PAD = 24;
const MASK = '••••••';

function variationCaption(pct: number | null): string {
  if (pct === null) return 'Sem comparação com o mês anterior';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% vs. mês anterior`;
}

/* ------------------------------------------------------------------ */
/* Peças da tela                                                       */
/* ------------------------------------------------------------------ */
function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={s.iconBtn}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityLabel={label}
    >
      <Feather name={icon} size={18} color={colors.text} />
    </TouchableOpacity>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={[s.infoRow, s.between]}>
      <Text style={s.muted}>{label}</Text>
      <Text style={s.value}>{value}</Text>
    </View>
  );
}

function SummaryCard({
  label,
  value,
  pct,
  positiveIsGood,
}: {
  label: string;
  value: string;
  pct: number | null;
  positiveIsGood?: boolean;
}) {
  const good = pct === null ? null : positiveIsGood ? pct >= 0 : pct <= 0;
  const color =
    good === null ? colors.textMuted : good ? colors.success : colors.danger;

  return (
    <Card style={s.summaryCard}>
      <Text style={s.muted}>{label}</Text>
      <Text style={s.summaryValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={[s.summaryCaption, { color }]}>{variationCaption(pct)}</Text>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Tela                                                                */
/* ------------------------------------------------------------------ */
export interface ContaDetalheScreenMobileProps {
  contaId: string;
  onExtrato?: () => void;
  onVerTodos?: () => void;
  onPressEntry?: (entry: OverviewEntry) => void;
}

export function ContaDetalheScreenMobile({
  contaId,
  onExtrato,
  onVerTodos,
  onPressEntry,
}: ContaDetalheScreenMobileProps) {
  const [hidden, setHidden] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [period, setPeriod] = useState<CashFlowPeriod>(6);

  const { data: conta, isLoading } = useContaDetalhe(contaId);
  const { data: cashFlowData } = useContaCashFlow(contaId, period);
  const emptyCashFlow = useMemo(() => createEmptyCashFlow(period), [period]);
  const cashFlow = cashFlowData ?? emptyCashFlow;

  const monthYear = formatMonthYear(new Date());
  const mask = (value: string) => (hidden ? MASK : value);

  function handleBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/contas');
  }

  function handleLogout() {
    setMenuOpen(false);
    logOut();
    router.replace('/login');
  }

  if (!conta) {
    return (
      <SafeAreaView edges={['top']} style={[s.safe, s.center]}>
        <Text style={s.muted}>
          {isLoading ? 'Carregando...' : 'Conta não encontrada.'}
        </Text>
        <TouchableOpacity onPress={handleBack} style={{ marginTop: 16 }}>
          <Text style={s.link}>Voltar</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const { summary } = conta;

  return (
    <SafeAreaView edges={['top']} style={s.safe}>
      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.headerRow}>
          <TouchableOpacity
            onPress={() => setMenuOpen(true)}
            accessibilityLabel="Abrir menu"
          >
            <Logo size={44} />
          </TouchableOpacity>
          <LogoText size={26} style={{ marginLeft: 10 }} />
        </View>

        <View style={[s.row, s.titleRow]}>
          <IconButton icon="arrow-left" label="Voltar" onPress={handleBack} />
          <Text style={s.title} numberOfLines={1}>
            {conta.nome}
          </Text>
        </View>

        <View style={[s.row, s.between, { marginTop: 20 }]}>
          <View>
            <Text style={s.muted}>Saldo</Text>
            <Text style={s.balance}>{mask(formatCurrency(conta.saldo))}</Text>
          </View>
          <IconButton
            icon={hidden ? 'eye' : 'eye-off'}
            label={hidden ? 'Mostrar valores' : 'Ocultar valores'}
            onPress={() => setHidden((h) => !h)}
          />
        </View>

        <InfoRow label="Tipo:" value={conta.tipo} />
        <InfoRow label="Instituição financeira:" value={conta.instituicao} />
        <TouchableOpacity
          style={[s.infoRow, s.between]}
          onPress={onExtrato}
          activeOpacity={0.85}
        >
          <Text style={s.bold}>Extrato</Text>
          <Feather name="chevron-right" size={18} color={colors.text} />
        </TouchableOpacity>

        <Text style={[s.muted, { marginTop: 20 }]}>Visão {monthYear}</Text>
        <View style={[s.row, { gap: 10, marginTop: 8 }]}>
          <SummaryCard
            label="Receitas"
            value={mask(formatCurrency(summary.income))}
            pct={summary.incomeVariationPct}
            positiveIsGood
          />
          <SummaryCard
            label="Despesas"
            value={mask(formatCurrency(summary.expenses))}
            pct={summary.expensesVariationPct}
          />
        </View>

        <View style={s.gap} />
        <CashFlowCard
          data={cashFlow}
          period={period}
          onPeriodChange={setPeriod}
        />
        <View style={s.gap} />
        <EntriesCard
          entries={conta.entries}
          emptyText="Nenhum lançamento nesta conta ainda."
          hideAmounts={hidden}
          onSeeAll={onVerTodos}
          onPressEntry={onPressEntry}
        />
        <View style={s.gap} />
        <CategoriesCard
          items={conta.expensesByCategory}
          emptyText="Nenhuma despesa registrada."
        />
      </ScrollView>

      <BottomTabBar active={null} />

      <AppDrawer
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeKey="contas"
        onLogout={handleLogout}
      />
    </SafeAreaView>
  );
}

export default ContaDetalheScreenMobile;

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: H_PAD, paddingBottom: 24 },
  gap: { height: 20 },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { justifyContent: 'space-between' },

  headerRow: { flexDirection: 'row', alignItems: 'center', marginTop: 20 },
  titleRow: { marginTop: 24, gap: 12 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, fontSize: 24, fontWeight: '800', color: colors.primary },
  balance: { fontSize: 22, fontWeight: '800', color: colors.text },

  muted: { fontSize: 13, color: colors.textMuted },
  value: { fontSize: 14, fontWeight: '500', color: colors.text },
  bold: { fontSize: 14, fontWeight: '700', color: colors.text },
  link: { fontSize: 11, fontWeight: '700', color: colors.primary },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    ...shadow,
  },

  summaryCard: { flex: 1, padding: 14 },
  summaryValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginVertical: 4,
  },
  summaryCaption: { fontSize: 11 },
});