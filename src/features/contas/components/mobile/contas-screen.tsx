import React, { useMemo, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { logOut } from '@features/auth/service';
import { BottomTabBar } from '@features/dashboard';
import {
  ActionSheet,
  AppDrawer,
  Logo,
  LogoText,
  type ActionSheetOption,
} from '@shared/components';
import { colors, radius, shadow } from '@shared/constants';
import { useContas } from '../../hooks/use-contas';
import type { Conta, FiltroConta } from '../../types/contas';

const NO_CONTAS: Conta[] = [];
const FILTROS: FiltroConta[] = ['Pessoal', 'Empresarial', 'Ambos'];

type ContaAction = 'ver' | 'editar' | 'deletar';

const CONTA_OPTIONS: ActionSheetOption<ContaAction>[] = [
  { key: 'ver', label: 'Visualizar conta', icon: 'eye' },
  { key: 'editar', label: 'Editar conta', icon: 'edit-2' },
  { key: 'deletar', label: 'Deletar conta', icon: 'trash-2', tone: 'danger' },
];

const CREATE_OPTIONS: ActionSheetOption<'criar'>[] = [
  { key: 'criar', label: 'Criar conta', icon: 'plus-circle' },
];

export interface ContasScreenMobileProps {
  onVisualizar?: (conta: Conta) => void;
  onEditar?: (conta: Conta) => void;
  onDeletar?: (conta: Conta) => void;
  onCriar?: () => void;
}

export function ContasScreenMobile({
  onVisualizar,
  onEditar,
  onDeletar,
  onCriar,
}: ContasScreenMobileProps) {
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<FiltroConta>('Empresarial');
  const [contaMenu, setContaMenu] = useState<Conta | null>(null);
  const [menuCriar, setMenuCriar] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const { data } = useContas();
  const contas = data ?? NO_CONTAS;

  const termo = busca.trim().toLowerCase();
  const filtradas = useMemo(
    () =>
      contas.filter(
        (c) =>
          (filtro === 'Ambos' || c.tipo === filtro) &&
          c.nome.toLowerCase().includes(termo),
      ),
    [contas, filtro, termo],
  );

  function handleContaAction(action: ContaAction) {
    if (!contaMenu) return;
    const conta = contaMenu;
    setContaMenu(null);
    if (action === 'ver') onVisualizar?.(conta);
    if (action === 'editar') onEditar?.(conta);
    if (action === 'deletar') onDeletar?.(conta);
  }

  function handleCriar() {
    setMenuCriar(false);
    onCriar?.();
  }

  function handleLogout() {
    setMenuOpen(false);
    logOut();
    router.replace('/login');
  }

  const header = (
    <View>
      <View style={s.headerRow}>
        <TouchableOpacity
          onPress={() => setMenuOpen(true)}
          accessibilityLabel="Abrir menu"
        >
          <Logo size={44} />
        </TouchableOpacity>
        <LogoText size={26} style={{ marginLeft: 10 }} />
      </View>

      <Text style={s.title}>Contas</Text>
      <Text style={s.subtitle}>Gerencie todas as suas contas em um só lugar</Text>

      <View style={s.search}>
        <Feather name="search" size={16} color={colors.textMuted} />
        <TextInput
          value={busca}
          onChangeText={setBusca}
          placeholder="Buscar conta"
          placeholderTextColor={colors.placeholder}
          style={s.searchInput}
        />
      </View>

      <View style={s.filtersRow}>
        <View style={s.chips}>
          {FILTROS.map((f) => {
            const ativo = f === filtro;
            return (
              <TouchableOpacity
                key={f}
                onPress={() => setFiltro(f)}
                style={[s.chip, ativo && s.chipAtivo]}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected: ativo }}
              >
                <Text style={[s.chipText, ativo && s.chipTextAtivo]}>{f}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <TouchableOpacity
          style={s.addButton}
          onPress={() => setMenuCriar(true)}
          activeOpacity={0.85}
          accessibilityLabel="Adicionar conta"
        >
          <Feather name="plus" size={22} color={colors.surface} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={s.safe}>
      <FlatList
        data={filtradas}
        keyExtractor={(c) => c.id}
        ListHeaderComponent={header}
        contentContainerStyle={s.list}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={s.empty}>
            {contas.length === 0
              ? 'Nenhuma conta cadastrada ainda. Toque em + para criar.'
              : 'Nenhuma conta encontrada.'}
          </Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={s.card}
            onPress={() => onVisualizar?.(item)}
            activeOpacity={0.85}
          >
            <View style={s.cardIcon}>
              <Feather name="dollar-sign" size={14} color={colors.surface} />
            </View>
            <Text style={s.cardName}>{item.nome}</Text>
            <TouchableOpacity
              hitSlop={12}
              onPress={() => setContaMenu(item)}
              accessibilityLabel={`Opções de ${item.nome}`}
            >
              <Feather name="more-horizontal" size={20} color={colors.text} />
            </TouchableOpacity>
          </TouchableOpacity>
        )}
      />

      <BottomTabBar active={null} />

      <ActionSheet
        visible={!!contaMenu}
        onClose={() => setContaMenu(null)}
        title={contaMenu?.nome}
        options={CONTA_OPTIONS}
        onSelect={handleContaAction}
      />
      <ActionSheet
        visible={menuCriar}
        onClose={() => setMenuCriar(false)}
        title="Nova conta"
        options={CREATE_OPTIONS}
        onSelect={handleCriar}
      />
      <AppDrawer
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeKey="contas"
        onLogout={handleLogout}
      />
    </SafeAreaView>
  );
}

export default ContasScreenMobile;

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { paddingHorizontal: 24, paddingBottom: 24 },

  headerRow: { flexDirection: 'row', alignItems: 'center', marginTop: 20 },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.primary,
    marginTop: 36,
  },
  subtitle: { fontSize: 14, color: colors.textMuted, marginTop: 6 },

  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 24,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, fontSize: 13, color: colors.text },

  filtersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 20,
  },
  chips: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 3,
  },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.sm },
  chipAtivo: { backgroundColor: colors.primarySoft },
  chipText: { fontSize: 13, color: colors.text },
  chipTextAtivo: { fontWeight: '700' },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    gap: 12,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    ...shadow,
  },
  cardIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardName: { flex: 1, fontSize: 15, fontWeight: '500', color: colors.text },

  empty: {
    textAlign: 'center',
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 24,
  },
});