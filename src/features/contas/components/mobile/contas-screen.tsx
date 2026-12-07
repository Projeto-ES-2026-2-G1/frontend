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
import { loggOut } from '@features/auth/service';
import { BottomTabBar } from '@features/dashboard';
import { ActionSheet, AppDrawer, AppHeader, ConfirmDialog, type ActionSheetOption, } from '@shared/components';
import { colors, radius, shadow } from '@shared/constants';
import { useContas, useDeleteConta } from '../../hooks/use-contas';
import type { Conta, FiltroConta } from '../../types/contas';
import { ContaAvatar } from './conta-avatar';

const NO_CONTAS: Conta[] = [];
const FILTROS: FiltroConta[] = ['Pessoal', 'Empresarial', 'Ambos'];

type ContaAction = 'ver' | 'editar' | 'deletar';

const CONTA_OPTIONS: ActionSheetOption<ContaAction>[] = [
  { key: 'ver', label: 'Visualizar conta', icon: 'eye' },
  { key: 'editar', label: 'Editar conta', icon: 'edit-2' },
  { key: 'deletar', label: 'Deletar conta', icon: 'trash-2', tone: 'danger' },
];

const CREATE_OPTIONS: ActionSheetOption<'criar'>[] = [
  { key: 'criar', label: 'Adicionar conta', icon: 'plus-circle' },
];

export interface ContasScreenMobileProps {
  onVisualizar?: (conta: Conta) => void;
  onEditar?: (conta: Conta) => void;
  onCriar?: () => void;
}

export function ContasScreenMobile({
  onVisualizar,
  onEditar,
  onCriar,
}: ContasScreenMobileProps) {
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<FiltroConta>('Empresarial');
  const [contaMenu, setContaMenu] = useState<Conta | null>(null);
  const [menuCriar, setMenuCriar] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [contaParaExcluir, setContaParaExcluir] = useState<Conta | null>(null);
  const [excluindo, setExcluindo] = useState(false);
  const [erroExcluir, setErroExcluir] = useState<string | undefined>();
  const { mutateAsync: deleteConta } = useDeleteConta();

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

    if (action === 'deletar') {
      setErroExcluir(undefined);
      setContaParaExcluir(conta);
      return;
    }
    setContaMenu(null);
    if (action === 'ver') onVisualizar?.(conta);
    if (action === 'editar') onEditar?.(conta);
  }

  async function handleConfirmarExclusao() {
    if (!contaParaExcluir) return;
    setExcluindo(true);
    setErroExcluir(undefined);
    try {
      await deleteConta(contaParaExcluir.id);
      setContaParaExcluir(null);
      setContaMenu(null);
    } catch {
      setErroExcluir('Não foi possível excluir a conta. Tente novamente.');
    } finally {
      setExcluindo(false);
    }
  }

  function handleCriar() {
    setMenuCriar(false);
    onCriar?.();
  }

  function handleLogout() {
    setMenuOpen(false);
    loggOut();
    router.replace('/login');
  }

  const header = (
    <View>
      <AppHeader onLogoPress={() => setMenuOpen(true)} />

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
              ? 'Nenhuma conta cadastrada ainda. Toque em + para adicionar.'
              : 'Nenhuma conta encontrada.'}
          </Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={s.card}
            onPress={() => onVisualizar?.(item)}
            activeOpacity={0.85}
          >
            <ContaAvatar uri={item.imageUri} size={32} />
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
      <ConfirmDialog
        visible={contaParaExcluir !== null}
        title="Excluir conta?"
        message={`A conta "${contaParaExcluir?.nome ?? ''}" será excluída permanentemente. Esta ação é irreversível.`}
        confirmLabel="Excluir"
        destructive
        loading={excluindo}
        error={erroExcluir}
        onConfirm={handleConfirmarExclusao}
        onCancel={() => setContaParaExcluir(null)}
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
  cardName: { flex: 1, fontSize: 15, fontWeight: '500', color: colors.text },

  empty: {
    textAlign: 'center',
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 24,
  },
});