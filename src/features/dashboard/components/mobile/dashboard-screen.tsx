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
const QUICK_ACTION_ROUTES: Record<
  QuickAction,
  '/registrar-despesa' | '/registrar-receita' | '/transferencia'
> = {
  despesa: '/registrar-despesa',
  receita: '/registrar-receita',
  transferencia: '/transferencia',
};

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
  const [scope, setScope] = useState<DashboardFilter['scope']>('personal');
  const [period, setPeriod] = useState<CashFlowPeriod>(6);

  const { companies, activeCompanyId, setActiveCompanyId } = useCompanies();
  const filter = useMemo<DashboardFilter>(() => scope === 'company'
    ? { scope, companyId: activeCompanyId ?? undefined }
    : { scope }, [scope, activeCompanyId]);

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

  function handleQuickAction(action: QuickAction) {
    setAddOpen(false);
    if (onQuickAction) onQuickAction(action);
    else router.push(QUICK_ACTION_ROUTES[action]);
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
          onSeeAll={() => router.push('/fluxo-de-caixa')}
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
      <AppDrawer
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