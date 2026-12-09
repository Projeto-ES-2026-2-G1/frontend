import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Redirect, router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import {
  FeedbackBanner,
  FilterChipRow,
  MobileAppShell,
  PrimaryButton,
  SearchBar,
  SegmentedControl,
  type FilterChipOption,
} from '@shared/components';
import { colors, FontFamily, radius, shadow } from '@shared/constants';
import { logOut, useIsLoggedIn } from '@features/auth';
import { useCompanies } from '@features/companies/context';
import { useCategories } from '../../context';
import { getCategoryErrorMessage } from '../../service';
import type {
  Category,
  CategoryContext,
  CategoryOrigin,
  CategoryPayload,
  CategoryTransactionType,
} from '../../types';
import {
  filterCategories,
  getCategoryContextLabel,
  sortCategories,
} from '../../validation';
import { CategoryCardMobile } from './category-card';
import { CategoryFormSheetMobile } from './category-form-sheet';
import { DeleteCategorySheetMobile } from './delete-category-sheet';

interface FeedbackMessage {
  variant: 'success' | 'error';
  text: string;
}

type TypeFilter = 'ALL' | CategoryTransactionType;
type OriginFilter = 'ALL' | CategoryOrigin;

const TYPE_FILTER_OPTIONS: readonly FilterChipOption<TypeFilter>[] = [
  { key: 'ALL', label: 'Todos os tipos' },
  { key: 'INCOME', label: 'Receita' },
  { key: 'EXPENSE', label: 'Despesa' },
] as const;

const ORIGIN_FILTER_OPTIONS: readonly FilterChipOption<OriginFilter>[] = [
  { key: 'ALL', label: 'Todas' },
  { key: 'STANDARD', label: 'Padrão' },
  { key: 'CUSTOM', label: 'Personalizada' },
] as const;

/**
 * Tela Mobile de gestão de categorias (`/categorias`, entrega F4.7 / #53).
 * Rota protegida: sem sessão autenticada, redireciona para `/login`.
 */
export function CategoriesScreenMobile() {
  const authenticated = useIsLoggedIn();
  const { activeCompany } = useCompanies();
  const {
    categories,
    hasCompletedInitialSelection,
    isLoading,
    error,
    reloadCategories,
    createCategory,
    updateCategory,
    deleteCategory,
    toggleStandardCategoryActive,
  } = useCategories();

  const [activeContext, setActiveContext] = useState<CategoryContext>('COMPANY');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [originFilter, setOriginFilter] = useState<OriginFilter>('ALL');

  const [formVisible, setFormVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [togglingCategoryId, setTogglingCategoryId] = useState<string | null>(
    null
  );
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);

  const companyCount = useMemo(
    () => categories.filter((item) => item.context === 'COMPANY').length,
    [categories]
  );

  const personalCount = useMemo(
    () => categories.filter((item) => item.context === 'PERSONAL').length,
    [categories]
  );

  const contextCategories = useMemo(
    () =>
      sortCategories(filterCategories(categories, { context: activeContext })),
    [activeContext, categories]
  );

  const standardInContext = useMemo(
    () => contextCategories.filter((item) => item.origin === 'STANDARD'),
    [contextCategories]
  );

  const activeStandardInContextCount = useMemo(
    () => standardInContext.filter((item) => item.isActive).length,
    [standardInContext]
  );

  const customInContextCount = useMemo(
    () => contextCategories.filter((item) => item.origin === 'CUSTOM').length,
    [contextCategories]
  );

  const filteredCategories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const byCriteria = filterCategories(contextCategories, {
      transactionType: typeFilter,
      origin: originFilter,
    });

    if (!query) return byCriteria;

    return byCriteria.filter((category) =>
      category.name.toLowerCase().includes(query)
    );
  }, [contextCategories, originFilter, searchQuery, typeFilter]);

  if (!authenticated) {
    return <Redirect href="/login" />;
  }

  const contextTabOptions: { key: CategoryContext; label: string }[] = [
    { key: 'COMPANY', label: `Empresa (${companyCount})` },
    { key: 'PERSONAL', label: `Pessoal (${personalCount})` },
  ];

  const contextLabel = getCategoryContextLabel(activeContext);
  const activeTotalInContext =
    activeStandardInContextCount + customInContextCount;
  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    typeFilter !== 'ALL' ||
    originFilter !== 'ALL';

  function handleOpenCreate() {
    setEditingCategory(null);
    setFormVisible(true);
  }

  function handleOpenEdit(category: Category) {
    setEditingCategory(category);
    setFormVisible(true);
  }

  function handleCloseForm() {
    setFormVisible(false);
    setEditingCategory(null);
  }

  function handleOpenChecklist() {
    router.push('/selecao-categorias?origem=categorias');
  }

  async function handleSubmitForm(payload: CategoryPayload) {
    if (editingCategory) {
      await updateCategory(editingCategory.id, payload);
      setActiveContext(payload.context);
      setFeedback({
        variant: 'success',
        text: `Categoria "${payload.name}" atualizada com sucesso.`,
      });
      return;
    }

    await createCategory(payload);
    setActiveContext(payload.context);
    setFeedback({
      variant: 'success',
      text: `Categoria "${payload.name}" criada com sucesso.`,
    });
  }

  async function handleConfirmDelete(category: Category) {
    await deleteCategory(category);
    setFeedback({
      variant: 'success',
      text: `Categoria "${category.name}" excluída com sucesso.`,
    });
  }

  async function handleToggleStandard(category: Category) {
    setTogglingCategoryId(category.id);
    setFeedback(null);

    try {
      await toggleStandardCategoryActive(category);
      setFeedback({
        variant: 'success',
        text: category.isActive
          ? `Categoria padrão "${category.name}" ocultada dos seletores.`
          : `Categoria padrão "${category.name}" ativada nos seletores.`,
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        text: getCategoryErrorMessage(err),
      });
    } finally {
      setTogglingCategoryId(null);
    }
  }

  function handleResetFilters() {
    setSearchQuery('');
    setTypeFilter('ALL');
    setOriginFilter('ALL');
  }

  const counterLabel =
    contextCategories.length === 1
      ? `Exibindo ${filteredCategories.length} de 1 categoria em ${contextLabel}`
      : `Exibindo ${filteredCategories.length} de ${contextCategories.length} categorias em ${contextLabel}`;

  return (
    <MobileAppShell
      activeDrawerKey="categorias"
      title="Categorias"
      subtitle="Padrão do sistema e personalizadas"
      activeCompanyName={activeCompany?.name}
      headerRight={
        <>
          <TouchableOpacity
            style={styles.iconAction}
            onPress={handleOpenChecklist}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Abrir checklist de categorias padrão"
          >
            <Feather name="check-square" size={18} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.addButton}
            onPress={handleOpenCreate}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Nova categoria personalizada"
          >
            <Feather name="plus" size={20} color={colors.surface} />
          </TouchableOpacity>
        </>
      }
      onLogout={() => {
        logOut();
        router.replace('/login');
      }}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {!hasCompletedInitialSelection ? (
          <FeedbackBanner
            variant="info"
            title="Personalize suas categorias padrão"
            message="Escolha quais categorias padrão deseja manter visíveis nos seletores de lançamento e filtros."
            actionLabel="Abrir checklist inicial"
            onAction={handleOpenChecklist}
            style={styles.mx}
          />
        ) : null}

        {feedback ? (
          <FeedbackBanner
            variant={feedback.variant}
            message={feedback.text}
            onDismiss={() => setFeedback(null)}
            style={styles.mx}
          />
        ) : null}

        {error ? (
          <FeedbackBanner
            variant="error"
            title="Erro ao carregar categorias"
            message={error}
            actionLabel="Tentar novamente"
            onAction={() => {
              void reloadCategories();
            }}
            style={styles.mx}
          />
        ) : null}

        <View style={styles.mx}>
          <SegmentedControl
            options={contextTabOptions}
            value={activeContext}
            onChange={setActiveContext}
          />
        </View>

        {/* Resumo do contexto ativo */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.summaryRow}
        >
          <View style={[styles.summaryCard, styles.summaryCardDark]}>
            <Text style={styles.summaryLabelLight}>Total em {contextLabel}</Text>
            <Text style={styles.summaryValueLight}>
              {contextCategories.length}
            </Text>
            <Text style={styles.summaryNoteLight}>
              {activeTotalInContext}{' '}
              {activeTotalInContext === 1 ? 'ativa' : 'ativas'} nos seletores
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Padrão ativas</Text>
            <Text style={styles.summaryValue}>
              {activeStandardInContextCount} de {standardInContext.length}
            </Text>
            <Text style={styles.summaryNote}>Fixas do sistema</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Personalizadas</Text>
            <Text style={styles.summaryValue}>{customInContextCount}</Text>
            <Text style={styles.summaryNote}>Criadas por você</Text>
          </View>
        </ScrollView>

        {/* Busca e filtros */}
        <View style={styles.filtersBlock}>
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={`Buscar categoria em ${contextLabel}...`}
            style={styles.mx}
          />

          <FilterChipRow
            options={TYPE_FILTER_OPTIONS}
            value={typeFilter}
            onChange={setTypeFilter}
            contentContainerStyle={styles.chipRowContent}
          />

          <FilterChipRow
            options={ORIGIN_FILTER_OPTIONS}
            value={originFilter}
            onChange={setOriginFilter}
            contentContainerStyle={styles.chipRowContent}
          />

          <View style={[styles.counterRow, styles.mx]}>
            <Text style={styles.counter}>{counterLabel}</Text>
            <TouchableOpacity
              onPress={handleOpenChecklist}
              accessibilityRole="button"
            >
              <Text style={styles.checklistLink}>Checklist padrão</Text>
            </TouchableOpacity>
          </View>
        </View>

        {isLoading && categories.length === 0 ? (
          <View style={[styles.stateCard, styles.mx]}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.stateSubtitle}>Carregando categorias...</Text>
          </View>
        ) : filteredCategories.length === 0 ? (
          <View style={[styles.stateCard, styles.mx]}>
            <View style={styles.stateIcon}>
              <Feather name="tag" size={22} color={colors.primary} />
            </View>
            <Text style={styles.stateTitle}>Nenhuma categoria encontrada</Text>
            <Text style={styles.stateSubtitle}>
              {hasActiveFilters
                ? 'Ajuste os filtros ou limpe a busca para visualizar as categorias deste contexto.'
                : `Nenhuma categoria disponível em ${contextLabel}. Crie uma categoria personalizada para começar.`}
            </Text>
            <View style={styles.stateActions}>
              {hasActiveFilters ? (
                <PrimaryButton
                  title="Limpar filtros"
                  variant="outline"
                  size="sm"
                  onPress={handleResetFilters}
                  style={styles.stateActionButton}
                />
              ) : null}
              <PrimaryButton
                title="Nova categoria"
                size="sm"
                icon="plus"
                onPress={handleOpenCreate}
                style={styles.stateActionButton}
              />
            </View>
          </View>
        ) : (
          <View style={[styles.list, styles.mx]}>
            {filteredCategories.map((category) => (
              <CategoryCardMobile
                key={category.id}
                category={category}
                isToggling={togglingCategoryId === category.id}
                disabled={Boolean(togglingCategoryId)}
                onToggleStandardActive={(item) => {
                  void handleToggleStandard(item);
                }}
                onEdit={handleOpenEdit}
                onDelete={setDeletingCategory}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <CategoryFormSheetMobile
        visible={formVisible}
        category={editingCategory}
        existingCategories={categories}
        defaultContext={activeContext}
        defaultTransactionType={typeFilter === 'INCOME' ? 'INCOME' : 'EXPENSE'}
        onClose={handleCloseForm}
        onSubmit={handleSubmitForm}
      />

      <DeleteCategorySheetMobile
        visible={Boolean(deletingCategory)}
        category={deletingCategory}
        onClose={() => setDeletingCategory(null)}
        onConfirm={handleConfirmDelete}
      />
    </MobileAppShell>
  );
}

export default CategoriesScreenMobile;

const styles = StyleSheet.create({
  mx: {
    marginHorizontal: 20,
  },
  iconAction: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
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
  scrollContent: {
    paddingTop: 4,
    paddingBottom: 28,
    gap: 14,
  },
  summaryRow: {
    paddingHorizontal: 20,
    gap: 12,
  },
  summaryCard: {
    width: 168,
    minHeight: 102,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 16,
    justifyContent: 'space-between',
    ...shadow,
  },
  summaryCardDark: {
    backgroundColor: colors.primary,
  },
  summaryLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 11,
    color: colors.textMuted,
  },
  summaryLabelLight: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  summaryValue: {
    fontFamily: FontFamily.title,
    fontSize: 22,
    color: colors.text,
    marginVertical: 4,
  },
  summaryValueLight: {
    fontFamily: FontFamily.title,
    fontSize: 26,
    color: colors.surface,
    marginVertical: 4,
  },
  summaryNote: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    color: colors.textMuted,
  },
  summaryNoteLight: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  filtersBlock: {
    gap: 10,
  },
  chipRowContent: {
    paddingHorizontal: 20,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  counter: {
    flex: 1,
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.textMuted,
  },
  checklistLink: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.primary,
  },
  list: {
    gap: 12,
  },
  stateCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    ...shadow,
  },
  stateIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: {
    fontFamily: FontFamily.title,
    fontSize: 17,
    color: colors.primary,
    textAlign: 'center',
  },
  stateSubtitle: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
    textAlign: 'center',
  },
  stateActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
    alignSelf: 'stretch',
  },
  stateActionButton: {
    flex: 1,
  },
});
