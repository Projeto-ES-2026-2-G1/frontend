import React, { useMemo, useRef, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Redirect, router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import {
  FeedbackBanner,
  Logo,
  LogoText,
  MobileAppShell,
  MobileBottomTabBar,
  SearchBar,
  SegmentedControl,
  type MobileDrawerKey,
} from '@shared/components';
import { colors as theme, FontFamily, radius, shadow } from '@shared';
import { formatCurrency, formatMonthYear } from '@shared/utils/formatters';
import { getAuthUser, logOut, useIsLoggedIn } from '@features/auth';
import { useCompanies } from '@features/companies/context';
import { TransactionFormSheetMobile } from '@features/transactions/components/mobile/transaction-form-sheet';
import { TransferFormSheetMobile } from '@features/transactions/components/mobile/transfer-form-sheet';
import { useTransactions } from '@features/transactions/context';
import type {
  FinancialTransaction,
  TransactionContext,
  TransactionType,
} from '@features/transactions/types';
import { useMobileDashboardData } from '../../hooks/use-dashboard-data';
import type {
  CashFlowPeriod,
  CategoryShare,
  Company,
  DashboardFilter,
  DashboardOverview,
  MonthlyCashFlow,
  OverviewEntry,
} from '../../types/overview';
import { OverviewFilter } from './overview-filter';
import { QuickActionsMenu, type QuickAction } from './quick-actions-menu';

export { MobileBottomTabBar as BottomTabBar };

const colors = {
  ...theme,
  bg: theme.background,
  card: theme.surface,
  muted: theme.textMuted,
};

type Kpi = {
  id: string;
  label: string;
  value: string;
  caption: string;
  highlight?: boolean;
  color?: boolean;
};

const PERIOD_OPTIONS: { key: CashFlowPeriod; label: string }[] = [
  { key: 3, label: '3 meses' },
  { key: 6, label: '6 meses' },
  { key: 12, label: '12 meses' },
];

const H_PAD = 24;
const KPI_GAP = 12;
const LIST_MAX_H = 270;
const CHART_H = 110;
const COL_W = 60;
const BAR_W = 16;

function variationCaption(pct: number | null): string {
  if (pct === null) return 'Sem comparação com o mês anterior';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% vs. mês anterior`;
}

function balanceCaption(filter: DashboardFilter, companies: Company[]): string {
  if (filter.scope === 'personal') return 'Contas pessoais';
  if (filter.scope === 'companies') return 'Todas as empresas';
  return (
    companies.find((c) => c.id === filter.companyId)?.name ??
    'Nenhuma empresa selecionada'
  );
}

function buildKpis(overview: DashboardOverview, caption: string): Kpi[] {
  const { summary } = overview;
  return [
    {
      id: 'balance',
      label: 'Saldo atual',
      value: formatCurrency(summary.balance),
      caption,
      highlight: true,
    },
    {
      id: 'income',
      label: 'Receitas',
      value: formatCurrency(summary.income),
      caption: variationCaption(summary.incomeVariationPct),
    },
    {
      id: 'expenses',
      label: 'Despesas',
      value: formatCurrency(summary.expenses),
      caption: variationCaption(summary.expensesVariationPct),
    },
  ];
}

function formatEntryDate(iso: string): string {
  const [, month, day] = iso.slice(0, 10).split('-');
  return day && month ? `${day}/${month}` : iso;
}

function resolveGreetingName(): string | null {
  const rawName = getAuthUser()?.name?.trim();
  if (!rawName) return null;
  return rawName.split(/\s+/)[0] ?? null;
}

/* ------------------------------------------------------------------ */
/* Peças da tela                                                       */
/* ------------------------------------------------------------------ */
function Header({
  onLogoPress,
  onAddPress,
}: {
  onLogoPress: () => void;
  onAddPress: () => void;
}) {
  return (
    <View style={s.headerRow}>
      <TouchableOpacity onPress={onLogoPress} accessibilityLabel="Abrir menu">
        <Logo size={44} />
      </TouchableOpacity>
      <LogoText size={26} style={{ marginLeft: 10 }} />
      <TouchableOpacity
        style={s.addButton}
        onPress={onAddPress}
        activeOpacity={0.85}
        accessibilityLabel="Novo lançamento"
      >
        <Feather name="plus" size={22} color={colors.card} />
      </TouchableOpacity>
    </View>
  );
}

function KpiCarousel({ kpis }: { kpis: Kpi[] }) {
  const { width: windowWidth } = useWindowDimensions();
  const kpiWidth = Math.max(150, Math.min(220, Math.round(windowWidth * 0.44)));
  const [index, setIndex] = useState(0);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (kpiWidth + KPI_GAP));
    const clamped = Math.max(0, Math.min(kpis.length - 1, i));
    if (clamped !== index) setIndex(clamped);
  };

  return (
    <View>
      <FlatList
        data={kpis}
        horizontal
        keyExtractor={(k) => k.id}
        showsHorizontalScrollIndicator={false}
        snapToInterval={kpiWidth + KPI_GAP}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: H_PAD }}
        ItemSeparatorComponent={() => <View style={{ width: KPI_GAP }} />}
        onScroll={onScroll}
        scrollEventThrottle={16}
        renderItem={({ item }) => (
          <View
            style={[
              s.kpi,
              { width: kpiWidth },
              item.highlight && s.kpiHighlight,
              item.color && s.kpiColor,
            ]}
          >
            <Text
              style={[
                s.kpiLabel,
                item.highlight && s.onPrimary,
                item.color && s.primary,
              ]}
            >
              {item.label}
            </Text>
            <Text
              style={[
                s.kpiValue,
                item.highlight && s.onPrimary,
                item.color && s.primary,
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {item.value}
            </Text>
            <Text
              style={[
                s.kpiCaption,
                item.highlight
                  ? s.onPrimary
                  : item.color
                    ? { color: colors.primary }
                    : { color: colors.success },
              ]}
            >
              {item.caption}
            </Text>
          </View>
        )}
      />
      <View style={s.dots}>
        {kpis.map((k, i) => (
          <View key={k.id} style={[s.dot, i === index && s.dotActive]} />
        ))}
      </View>
    </View>
  );
}

function CashFlowChart({
  data,
  period,
  onPeriodChange,
}: {
  data: MonthlyCashFlow[];
  period: CashFlowPeriod;
  onPeriodChange: (period: CashFlowPeriod) => void;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);

  const peak = Math.max(0, ...data.flatMap((c) => [c.income, c.expense]));
  const hasData = peak > 0;
  const barHeight = (value: number) =>
    Math.max(3, hasData ? (value / peak) * CHART_H : 0);

  const colW = Math.max(
    COL_W,
    width > 0 && data.length > 0 ? Math.floor(width / data.length) : 0
  );

  return (
    <View style={[s.card, s.mx]}>
      <View style={s.rowBetween}>
        <Text style={s.cardTitle}>Fluxo de caixa</Text>
        <View style={s.row}>
          <Legend color={colors.primary} label="Receitas" />
          <Legend color={colors.primarySoft} label="Despesas" />
        </View>
      </View>

      <View style={s.periodRow}>
        <SegmentedControl
          size="sm"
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
          style={s.chart}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          onContentSizeChange={() =>
            scrollRef.current?.scrollToEnd({ animated: false })
          }
        >
          {data.map((c, idx) => (
            <View key={`${c.label}-${idx}`} style={[s.chartCol, { width: colW }]}>
              <View
                style={[
                  s.row,
                  { alignItems: 'flex-end', height: CHART_H, gap: 4 },
                ]}
              >
                <View
                  style={[
                    s.bar,
                    {
                      height: barHeight(c.income),
                      backgroundColor: colors.primary,
                      opacity: hasData ? 1 : 0.35,
                    },
                  ]}
                />
                <View
                  style={[
                    s.bar,
                    {
                      height: barHeight(c.expense),
                      backgroundColor: colors.primarySoft,
                      opacity: hasData ? 1 : 0.35,
                    },
                  ]}
                />
              </View>
              <Text style={s.chartLabel}>{c.label}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const Legend = ({ color, label }: { color: string; label: string }) => (
  <View style={[s.row, { marginLeft: 8 }]}>
    <View
      style={{
        width: 7,
        height: 7,
        backgroundColor: color,
        marginRight: 4,
      }}
    />
    <Text style={s.legendLabel}>{label}</Text>
  </View>
);

const Tag = ({ label, negative }: { label: string; negative?: boolean }) => (
  <View
    style={[
      s.tag,
      { backgroundColor: negative ? colors.dangerTint : colors.primaryTint },
    ]}
  >
    <Text
      style={[s.tagText, { color: negative ? colors.danger : colors.success }]}
    >
      {label}
    </Text>
  </View>
);

function LatestEntries({
  entries,
  searching,
  onPressViewAll,
  onSelectEntry,
}: {
  entries: OverviewEntry[];
  searching: boolean;
  onPressViewAll: () => void;
  onSelectEntry: (entry: OverviewEntry) => void;
}) {
  return (
    <View style={[s.card, s.mx]}>
      <View style={[s.rowBetween, s.cardHeader]}>
        <Text style={s.cardTitle}>Últimos lançamentos</Text>
        <TouchableOpacity onPress={onPressViewAll} accessibilityRole="button">
          <Text style={s.link}>Ver todos</Text>
        </TouchableOpacity>
      </View>

      {entries.length === 0 ? (
        <Text style={s.empty}>
          {searching
            ? 'Nenhum lançamento encontrado.'
            : 'Nenhum lançamento ainda. Toque em + para registrar.'}
        </Text>
      ) : (
        <ScrollView
          style={{ maxHeight: LIST_MAX_H }}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
        >
          {entries.map((e, i) => {
            const neg = e.amount < 0;
            return (
              <TouchableOpacity
                key={e.id}
                style={[s.listItem, i > 0 && s.divider]}
                onPress={() => onSelectEntry(e)}
                activeOpacity={0.75}
                accessibilityRole="button"
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.itemTitle}>{e.title}</Text>
                  <View style={[s.row, { marginTop: 4 }]}>
                    <Tag label={e.category} negative={neg} />
                    <Text style={s.itemDate}>{formatEntryDate(e.date)}</Text>
                  </View>
                </View>
                <Text
                  style={[
                    s.amount,
                    { color: neg ? colors.danger : colors.success },
                  ]}
                >
                  {neg ? '- ' : '+ '}
                  {formatCurrency(Math.abs(e.amount))}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

function ExpensesByCategory({ items }: { items: CategoryShare[] }) {
  return (
    <View style={[s.card, s.mx]}>
      <View style={[s.rowBetween, { marginBottom: 12 }]}>
        <Text style={s.cardTitle}>Despesas por categoria</Text>
        <TouchableOpacity
          onPress={() => router.push('/categorias')}
          accessibilityRole="button"
        >
          <Text style={s.link}>Gerenciar</Text>
        </TouchableOpacity>
      </View>

      {items.length === 0 ? (
        <Text style={s.empty}>Sem despesas neste período.</Text>
      ) : (
        <ScrollView
          style={{ maxHeight: LIST_MAX_H - 40 }}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
        >
          {items.map((c, i) => (
            <View key={c.name} style={{ marginBottom: 16 }}>
              <View style={s.rowBetween}>
                <Text style={s.catName}>{c.name}</Text>
                <Text style={s.catPct}>{c.pct}%</Text>
              </View>
              <View style={s.track}>
                <View
                  style={[
                    s.fill,
                    {
                      width: `${c.pct}%`,
                      backgroundColor:
                        i < 2 ? colors.primary : colors.primarySoft,
                    },
                  ]}
                />
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

export type DashboardScreenMobileProps = {
  onLogout?: () => void;
  onNavigate?: (key: string) => void;
  onQuickAction?: (action: QuickAction) => void;
};

export function DashboardScreenMobile({
  onLogout,
  onNavigate,
  onQuickAction,
}: DashboardScreenMobileProps) {
  const authenticated = useIsLoggedIn();
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [txSheetOpen, setTxSheetOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('EXPENSE');
  const [editingTx, setEditingTx] = useState<FinancialTransaction | null>(null);
  const [transferSheetOpen, setTransferSheetOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [filter, setFilter] = useState<DashboardFilter>({ scope: 'personal' });
  const [period, setPeriod] = useState<CashFlowPeriod>(6);

  const { companies: fullCompanies, activeCompany } = useCompanies();
  const { transactions } = useTransactions();
  const companies = useMemo<Company[]>(
    () =>
      fullCompanies.map((company) => ({
        id: company.id,
        name: company.name,
        isPrimary: company.isPrimary,
      })),
    [fullCompanies]
  );

  const { overview, cashFlow } = useMobileDashboardData(filter, period);

  const kpis = useMemo(
    () => buildKpis(overview, balanceCaption(filter, companies)),
    [overview, filter, companies]
  );

  const term = query.trim().toLowerCase();
  const entries = useMemo(
    () =>
      term
        ? overview.entries.filter(
            (e) =>
              e.title.toLowerCase().includes(term) ||
              e.category.toLowerCase().includes(term)
          )
        : overview.entries,
    [overview.entries, term]
  );

  if (!authenticated) {
    return <Redirect href="/login" />;
  }

  const monthYear = formatMonthYear(new Date());
  const firstName = resolveGreetingName();

  function handleSelectDrawerItem(key: MobileDrawerKey) {
    if (onNavigate) {
      onNavigate(key);
      return;
    }
    if (key === 'inicio') return;
    if (key === 'fluxo-de-caixa') {
      router.push('/fluxo-de-caixa');
    } else if (key === 'empresas') {
      router.push('/empresas');
    } else if (key === 'contas') {
      router.push('/contas');
    } else if (key === 'categorias') {
      router.push('/categorias');
    }
  }

  const defaultModalContext: TransactionContext =
    filter.scope === 'personal' ? 'PERSONAL' : 'COMPANY';

  const defaultTransferDirection =
    filter.scope === 'personal'
      ? 'PERSONAL_TO_COMPANY'
      : 'COMPANY_TO_PERSONAL';

  function handleQuickAction(action: QuickAction) {
    setAddOpen(false);
    if (onQuickAction) {
      onQuickAction(action);
      return;
    }

    if (action === 'transferencia') {
      setTransferSheetOpen(true);
      return;
    }

    setEditingTx(null);
    setTxDefaultType(action === 'receita' ? 'INCOME' : 'EXPENSE');
    setTxSheetOpen(true);
  }

  function handleSelectEntry(entry: OverviewEntry) {
    const full = transactions.find((tx) => tx.id === entry.id);
    if (!full) {
      router.push('/fluxo-de-caixa');
      return;
    }
    setEditingTx(full);
    setTxDefaultType(full.type);
    setTxSheetOpen(true);
  }

  function handleLogout() {
    setMenuOpen(false);
    if (onLogout) {
      onLogout();
      return;
    }
    logOut();
    router.replace('/login');
  }

  return (
    <MobileAppShell
      hideHeader
      activeDrawerKey="inicio"
      activeTab="inicio"
      activeCompanyName={activeCompany?.name}
      drawerOpen={menuOpen}
      onDrawerOpenChange={setMenuOpen}
      onSelectDrawerItem={handleSelectDrawerItem}
      onLogout={handleLogout}
    >
      <ScrollView
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.mx}>
          <Header
            onLogoPress={() => setMenuOpen(true)}
            onAddPress={() => setAddOpen(true)}
          />
          {feedback ? (
            <FeedbackBanner
              variant="success"
              message={feedback}
              onDismiss={() => setFeedback(null)}
              style={s.feedbackBanner}
            />
          ) : null}
          <Text style={s.hello}>
            {firstName ? `Olá, ${firstName}` : 'Olá, bem-vindo de volta'}
          </Text>
          <Text style={s.subtitle}>Resumo financeiro de {monthYear}</Text>
          <SearchBar
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar lançamentos"
            style={s.search}
          />
          <Text style={s.overview}>Visão geral · {monthYear}</Text>
          <OverviewFilter
            value={filter}
            companies={companies}
            onChange={setFilter}
          />
        </View>

        <KpiCarousel kpis={kpis} />
        <View style={s.gap} />
        <CashFlowChart
          data={cashFlow}
          period={period}
          onPeriodChange={setPeriod}
        />
        <View style={s.gap} />
        <LatestEntries
          entries={entries}
          searching={term.length > 0}
          onPressViewAll={() => router.push('/fluxo-de-caixa')}
          onSelectEntry={handleSelectEntry}
        />
        <View style={s.gap} />
        <ExpensesByCategory items={overview.expensesByCategory} />
        <View style={s.gap} />
      </ScrollView>

      <QuickActionsMenu
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        onSelect={handleQuickAction}
      />

      <TransactionFormSheetMobile
        visible={txSheetOpen}
        transaction={editingTx}
        defaultType={txDefaultType}
        defaultContext={defaultModalContext}
        onClose={() => {
          setTxSheetOpen(false);
          setEditingTx(null);
        }}
        onSaved={(saved, wasEditing) =>
          setFeedback(
            wasEditing
              ? `Lançamento "${saved.description}" atualizado com sucesso.`
              : `Lançamento "${saved.description}" registrado com sucesso.`
          )
        }
      />

      <TransferFormSheetMobile
        visible={transferSheetOpen}
        defaultDirection={defaultTransferDirection}
        onClose={() => setTransferSheetOpen(false)}
        onSaved={() => setFeedback('Transferência registrada com sucesso.')}
      />
    </MobileAppShell>
  );
}

export default DashboardScreenMobile;

const s = StyleSheet.create({
  mx: { marginHorizontal: H_PAD },
  gap: { height: 20 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  onPrimary: { color: colors.card },
  primary: { color: theme.primary },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },

  hello: {
    fontFamily: FontFamily.title,
    fontSize: 20,
    color: colors.primary,
    marginTop: 18,
  },
  feedbackBanner: {
    marginTop: 14,
  },
  subtitle: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.muted,
    marginTop: 4,
  },
  search: {
    marginTop: 22,
  },
  overview: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: colors.muted,
    marginTop: 20,
    marginBottom: 12,
  },

  kpi: {
    minHeight: 108,
    borderRadius: radius.lg,
    ...shadow,
    backgroundColor: colors.card,
    padding: 16,
    justifyContent: 'space-between',
  },
  kpiHighlight: { backgroundColor: colors.primary },
  kpiLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 11,
    color: colors.muted,
  },
  kpiColor: { backgroundColor: colors.primarySoft },
  kpiValue: {
    fontFamily: FontFamily.title,
    fontSize: 18,
    color: colors.text,
    marginVertical: 8,
  },
  kpiCaption: {
    fontFamily: FontFamily.body,
    fontSize: 10,
    color: colors.muted,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#C9CEC9' },
  dotActive: { width: 16, backgroundColor: colors.primary },

  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 16,
    ...shadow,
  },
  cardHeader: {
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  cardTitle: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: colors.primary,
  },
  link: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
    color: colors.primary,
  },
  empty: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.muted,
    textAlign: 'center',
    paddingVertical: 20,
  },

  chart: { marginTop: 16 },
  periodRow: { marginTop: 12 },
  chartCol: { alignItems: 'center' },
  bar: { width: BAR_W, borderRadius: 2 },
  chartLabel: {
    fontFamily: FontFamily.body,
    fontSize: 9,
    color: colors.muted,
    marginTop: 8,
  },
  legendLabel: {
    fontFamily: FontFamily.body,
    fontSize: 9,
    color: colors.muted,
  },

  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  itemTitle: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.text,
  },
  itemDate: {
    fontFamily: FontFamily.body,
    fontSize: 9,
    color: colors.muted,
    marginLeft: 6,
  },
  amount: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
  },
  tag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  tagText: { fontFamily: FontFamily.bodyBold, fontSize: 9 },

  catName: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.text,
  },
  catPct: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
    color: colors.text,
  },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.track,
    marginTop: 8,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 3 },
});
