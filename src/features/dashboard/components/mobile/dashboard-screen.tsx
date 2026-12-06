import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { AppDrawer, AppHeader } from '@shared/components';
import { colors as theme, radius, shadow } from '@shared';
import { formatCurrency, formatMonthYear } from '@shared/utils/formatters';
import { logOut } from '@/features/auth';
import { router } from 'expo-router';
import {
  useCashFlow,
  useOverview,
} from '../../hooks/use-dashboard-data';
import {
  createEmptyCashFlow,
  createEmptyOverview,
} from '../../service/dashboard.service';
import type {
  CashFlowPeriod,
  Company,
  DashboardFilter,
  DashboardOverview,
} from '../../types/overview';
import { useCompanies } from '@features/companies/context';
import { ActiveCompanySelector } from '@features/companies/components/mobile/company-controls';
import { CashFlowCard } from './cash-flow-card';
import { CategoriesCard } from './categories-card';
import { EntriesCard } from './entries-card';
import { OverviewFilter } from './overview-filter';
import { QuickActionsMenu, type QuickAction } from './quick-actions-menu';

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

const DRAWER_SECTIONS: DrawerSection[] = [
  { items: [{ key: 'inicio', label: 'Início', icon: 'home' }] },
  {
    title: 'Gerenciamento',
    items: [
      { key: 'empresas', label: 'Empresas', icon: 'briefcase' },
      { key: 'contas', label: 'Contas', icon: 'credit-card' },
      { key: 'categorias', label: 'Categorias', icon: 'tag' },
    ],
  },
];

const PERIOD_OPTIONS: { key: CashFlowPeriod; label: string }[] = [
  { key: 3, label: '3 meses' },
  { key: 6, label: '6 meses' },
  { key: 12, label: '12 meses' },
];

const { width: SCREEN_W } = Dimensions.get('window');
const H_PAD = 24;
const KPI_W = SCREEN_W * 0.42;
const KPI_GAP = 12;

/* ------------------------------------------------------------------ */
/* Dados -> o que aparece na tela                                      */
/* ------------------------------------------------------------------ */
function variationCaption(pct: number | null): string {
  if (pct === null) return 'Sem comparação com o mês anterior';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% vs. mês anterior`;
}

function pendingCaption(count: number): string {
  if (count === 0) return 'Nenhuma cobrança pendente';
  return count === 1 ? '1 cobrança pendente' : `${count} cobranças pendentes`;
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
    {
      id: 'receivable',
      label: 'A receber',
      value: formatCurrency(summary.receivable),
      caption: pendingCaption(summary.pendingChargesCount),
      color: true,
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Peças da tela                                                       */
/* ------------------------------------------------------------------ */

function KpiCarousel({ kpis }: { kpis: Kpi[] }) {
  const [index, setIndex] = useState(0);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (KPI_W + KPI_GAP));
    if (i !== index) setIndex(i);
  };
  return (
    <View>
      <FlatList
        data={kpis}
        horizontal
        keyExtractor={(k) => k.id}
        showsHorizontalScrollIndicator={false}
        snapToInterval={KPI_W + KPI_GAP}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: H_PAD }}
        ItemSeparatorComponent={() => <View style={{ width: KPI_GAP }} />}
        onScroll={onScroll}
        scrollEventThrottle={16}
        renderItem={({ item }) => (
          <View
            style={[
              s.kpi,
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
    width > 0 ? Math.floor(width / data.length) : 0,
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
          {data.map((c) => (
            <View key={c.label} style={[s.chartCol, { width: colW }]}>
              <View
                style={[s.row, { alignItems: 'flex-end', height: CHART_H, gap: 4 }]}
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
    <Text style={{ fontSize: 9, color: colors.muted }}>{label}</Text>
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
}: {
  entries: OverviewEntry[];
  searching: boolean;
}) {
  return (
    <View style={[s.card, s.mx]}>
      <View style={[s.rowBetween, s.cardHeader]}>
        <Text style={s.cardTitle}>Últimos lançamentos</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Ver todos os lançamentos" onPress={() => router.push('/fluxo-de-caixa')}>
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
              <View key={e.id} style={[s.listItem, i > 0 && s.divider]}>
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
              </View>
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
      <Text style={[s.cardTitle, { marginBottom: 12 }]}>
        Despesas por categoria
      </Text>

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

type TabKey = 'inicio' | 'mov' | 'rel' | 'perfil';
const TABS: {
  key: TabKey;
  label: string;
  icon: keyof typeof Feather.glyphMap;
}[] = [
  { key: 'inicio', label: 'Início', icon: 'home' },
  { key: 'mov', label: 'Histórico', icon: 'clock' },
  { key: 'rel', label: 'Relatórios', icon: 'trending-up' },
  { key: 'perfil', label: 'Perfil', icon: 'user' },
];

export function BottomTabBar({
  active = 'inicio',
  onChange,
}: {
  active?: TabKey | null;
  onChange?: (k: TabKey) => void;
}) {
  function handlePress(key: TabKey) {
    if (key === active) return;
    if (onChange) {
      onChange(key);
      return;
    }
    if (key === 'inicio') router.dismissTo('/dashboard');
    // TODO: Histórico, Relatórios e Perfil ainda não têm tela.
  }

  return (
    <SafeAreaView edges={['bottom']} style={s.tabBar}>
      {TABS.map((t) => {
        const on = t.key === active;
        return (
          <TouchableOpacity
            key={t.key}
            style={s.tab}
            onPress={() => handlePress(t.key)}
          >
            <View
              style={[s.tabIcon, on && { backgroundColor: colors.primaryTint }]}
            >
              <Feather
                name={t.icon}
                size={20}
                color={on ? colors.primary : colors.muted}
              />
            </View>
            <Text
              style={[
                s.tabLabel,
                on && { color: colors.primary, fontWeight: '700' },
              ]}
            >
              {t.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </SafeAreaView>
  );
}

/* ------------------------------------------------------------------ */
/* Tela                                                                */
/* ------------------------------------------------------------------ */
export type DashboardScreenMobileProps = {
  onLogout?: () => void;
  onQuickAction?: (action: QuickAction) => void;
};

export function DashboardScreenMobile({
  onLogout,
  onQuickAction,
}: DashboardScreenMobileProps) {
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [filter, setFilter] = useState<DashboardFilter>({ scope: 'personal' });
  const [period, setPeriod] = useState<CashFlowPeriod>(6);

  const { data: companiesData } = useCompanies();
  const companies = companiesData ?? NO_COMPANIES;

  const { data } = useOverview(filter);
  const emptyOverview = useMemo(() => createEmptyOverview(), []);
  const overview = data ?? emptyOverview;

  const { data: cashFlowData } = useCashFlow(filter, period);
  const emptyCashFlow = useMemo(() => createEmptyCashFlow(period), [period]);
  const cashFlow = cashFlowData ?? emptyCashFlow;

  const kpis = useMemo(
    () => buildKpis(overview, balanceCaption(filter, companies)),
    [overview, filter, companies],
  );

  const term = query.trim().toLowerCase();
  const entries = useMemo(
    () =>
      term
        ? overview.entries.filter(
            (e) =>
              e.title.toLowerCase().includes(term) ||
              e.category.toLowerCase().includes(term),
          )
        : overview.entries,
    [overview.entries, term],
  );

  const monthYear = formatMonthYear(new Date());

  function handleSelectItem(key: string) {
    setMenuOpen(false);
    if (key === 'inicio') {
      router.replace('/dashboard');
      return;
    }
    if (key === 'empresas' && !onNavigate) {
      router.push('/empresas');
    if (key === 'categorias' && !onNavigate) {
      router.push('/categorias');
      return;
    }
    onNavigate?.(key);
  }

  function handleQuickAction(action: QuickAction) {
    setAddOpen(false);
    onQuickAction?.(action);
  }

  function handleLogout() {
    setMenuOpen(false);
    if (onLogout) return onLogout();
    logOut();
    router.replace('/login');
  }

  return (
    <SafeAreaView edges={['top']} style={s.safe}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.mx}>
          <AppHeader
            onLogoPress={() => setMenuOpen(true)}
            right={
              <TouchableOpacity
                style={s.addButton}
                onPress={() => setAddOpen(true)}
                activeOpacity={0.85}
                accessibilityLabel="Novo lançamento"
              >
                <Feather name="plus" size={22} color={colors.card} />
              </TouchableOpacity>
            }
          />
          <ActiveCompanySelector />
          <Text style={s.hello}>Olá, bem-vindo de volta</Text>
          <Text style={s.subtitle}>Resumo financeiro de {monthYear}</Text>
          <View style={s.search}>
            <Feather name="search" size={16} color={colors.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar lançamentos"
              placeholderTextColor={colors.placeholder}
              style={s.searchInput}
            />
          </View>
          <Text style={s.overview}>Visão geral · {monthYear}</Text>
          <OverviewFilter
            value={filter}
            companies={companies}
            onChange={next => {
              setScope(next.scope);
              if (next.companyId) setActiveCompanyId(next.companyId);
            }}
          />
        </View>

        <KpiCarousel kpis={kpis} />
        <View style={s.gap} />
        <CashFlowCard
          style={s.mx}
          data={cashFlow}
          period={period}
          onPeriodChange={setPeriod}
        />
        <View style={s.gap} />
        <EntriesCard
          style={s.mx}
          entries={entries}
          emptyText={
            term.length > 0
              ? 'Nenhum lançamento encontrado.'
              : 'Nenhum lançamento ainda. Toque em + para registrar.'
          }
        />
        <View style={s.gap} />
        <CategoriesCard style={s.mx} items={overview.expensesByCategory} />
        <View style={s.gap} />
      </ScrollView>
      <BottomTabBar onChange={tab => {
        if (tab === 'mov') router.push('/fluxo-de-caixa');
      }} />
      <SideDrawer
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeKey="inicio"
        onLogout={handleLogout}
      />
      <QuickActionsMenu
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        onSelect={handleQuickAction}
      />
    </SafeAreaView>
  );
}

export default DashboardScreenMobile;

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  mx: { marginHorizontal: H_PAD },
  gap: { height: 20 },
  onPrimary: { color: colors.card },
  primary: { color: theme.primary },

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
    fontSize: 19,
    fontWeight: '700',
    color: colors.primary,
    marginTop: 18,
  },
  subtitle: { fontSize: 12, color: colors.muted, marginTop: 4 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 30,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  searchInput: { flex: 1, fontSize: 13, color: colors.text },
  overview: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 20,
    marginBottom: 12,
  },

  kpi: {
    width: KPI_W,
    minHeight: 108,
    borderRadius: radius.lg,
    ...shadow,
    backgroundColor: colors.card,
    padding: 16,
    justifyContent: 'space-between',
  },
  kpiHighlight: { backgroundColor: colors.primary },
  kpiLabel: { fontSize: 11, color: colors.muted },
  kpiColor: { backgroundColor: colors.primarySoft },
  kpiValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginVertical: 8,
  },
  kpiCaption: { fontSize: 10, color: colors.muted },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#C9CEC9' },
  dotActive: { width: 16, backgroundColor: colors.primary },

  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tab: { flex: 1, alignItems: 'center' },
  tabIcon: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 10 },
  tabLabel: { fontSize: 10, color: colors.muted, marginTop: 4 },
});