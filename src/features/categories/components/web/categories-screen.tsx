import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandColors, FontFamily } from '@shared';
import { useResponsive } from '@shared/hooks';
import { useIsLoggedIn } from '@features/auth';
import { DashboardSidebar } from '@features/dashboard/components/web/dashboard-sidebar';
import { PlusIcon } from '@features/dashboard/components/web/icons';
import { useCategories } from '../../context';
import { getCategoryErrorMessage } from '../../service';
import type {
  Category,
  CategoryContext,
  CategoryOrigin,
  CategoryPayload,
  CategoryTransactionType,
} from '../../types';
import { filterCategories, getCategoryContextLabel } from '../../validation';
import { CategoryCard } from './category-card';
import { CategoryFormModal } from './category-form-modal';
import { DeleteCategoryModal } from './delete-category-modal';
import {
  BuildingIcon,
  CloseIcon,
  SlidersIcon,
  TagIcon,
  UserIcon,
} from './icons';

interface FeedbackMessage {
  type: 'success' | 'error';
  text: string;
}

type TypeFilter = 'ALL' | CategoryTransactionType;
type OriginFilter = 'ALL' | CategoryOrigin;

/**
 * Tela Web de gestão de categorias (`/categorias`, Página 7 do protótipo — entrega F4.6).
 * Rota protegida: sem sessão autenticada, redireciona para `/login`.
 */
export function CategoriesScreen() {
  const loggedIn = useIsLoggedIn();
  const { isMenuInline } = useResponsive();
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
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [originFilter, setOriginFilter] = useState<OriginFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [formModalVisible, setFormModalVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);

  const companyCategories = useMemo(
    () => categories.filter((item) => item.context === 'COMPANY'),
    [categories]
  );

  const personalCategories = useMemo(
    () => categories.filter((item) => item.context === 'PERSONAL'),
    [categories]
  );

  const contextCategories = useMemo(
    () => (activeContext === 'COMPANY' ? companyCategories : personalCategories),
    [activeContext, companyCategories, personalCategories]
  );

  const activeStandardInContextCount = useMemo(
    () =>
      contextCategories.filter(
        (item) => item.origin === 'STANDARD' && item.isActive
      ).length,
    [contextCategories]
  );

  const totalStandardInContextCount = useMemo(
    () => contextCategories.filter((item) => item.origin === 'STANDARD').length,
    [contextCategories]
  );

  const customInContextCount = useMemo(
    () => contextCategories.filter((item) => item.origin === 'CUSTOM').length,
    [contextCategories]
  );

  const filteredCategories = useMemo(() => {
    const byFilters = filterCategories(contextCategories, {
      transactionType: typeFilter,
      origin: originFilter,
    });

    const query = searchQuery.trim().toLowerCase();
    if (!query) return byFilters;

    return byFilters.filter((category) =>
      category.name.toLowerCase().includes(query)
    );
  }, [contextCategories, typeFilter, originFilter, searchQuery]);

  if (!loggedIn) {
    return <Redirect href="/login" />;
  }

  function handleOpenCreate() {
    setEditingCategory(null);
    setFormModalVisible(true);
  }

  function handleOpenEdit(category: Category) {
    setEditingCategory(category);
    setFormModalVisible(true);
  }

  function handleCloseFormModal() {
    setFormModalVisible(false);
    setEditingCategory(null);
  }

  async function handleSubmitForm(payload: CategoryPayload) {
    if (editingCategory) {
      await updateCategory(editingCategory.id, payload);
      setActiveContext(payload.context);
      setFeedback({
        type: 'success',
        text: `Categoria "${payload.name}" atualizada com sucesso.`,
      });
      return;
    }

    await createCategory(payload);
    setActiveContext(payload.context);
    setFeedback({
      type: 'success',
      text: `Categoria personalizada "${payload.name}" criada em ${getCategoryContextLabel(
        payload.context
      )}.`,
    });
  }

  async function handleConfirmDelete(category: Category) {
    await deleteCategory(category);
    setFeedback({
      type: 'success',
      text: `Categoria "${category.name}" excluída com sucesso.`,
    });
  }

  async function handleToggleStandardVisibility(category: Category) {
    setTogglingId(category.id);
    setFeedback(null);

    try {
      await toggleStandardCategoryActive(category);
      setFeedback({
        type: 'success',
        text: category.isActive
          ? `Categoria padrão "${category.name}" ocultada dos seletores de lançamento e filtro.`
          : `Categoria padrão "${category.name}" ativada novamente nos seletores.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getCategoryErrorMessage(err),
      });
    } finally {
      setTogglingId(null);
    }
  }

  function handleOpenChecklist() {
    router.push('/selecao-categorias?origem=categorias');
  }

  function handleResetFilters() {
    setSearchQuery('');
    setTypeFilter('ALL');
    setOriginFilter('ALL');
  }

  const hasActiveFilters =
    searchQuery.trim().length > 0 || typeFilter !== 'ALL' || originFilter !== 'ALL';

  return (
    <SafeAreaView
      style={[styles.safeArea, isMenuInline && styles.safeAreaInline]}
    >
      <View style={[styles.app, isMenuInline && styles.appInline]}>
        <DashboardSidebar isCompact={isMenuInline} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.principal,
            isMenuInline && styles.principalCompact,
          ]}
          showsVerticalScrollIndicator
        >
          {/* Cabeçalho da página */}
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>Categorias</Text>
              <Text style={styles.subtitle}>
                Organize categorias padrão e personalizadas separadas entre Empresa e Pessoal.
              </Text>
            </View>

            <View
              style={[
                styles.headerActions,
                isMenuInline && styles.headerActionsCompact,
              ]}
            >
              <Pressable
                style={({ pressed }) => [
                  styles.checklistButton,
                  pressed && styles.checklistButtonPressed,
                ]}
                accessibilityRole="button"
                onPress={handleOpenChecklist}
              >
                <SlidersIcon size={17} color={BrandColors.darkGreen} />
                <Text style={styles.checklistButtonText}>Checklist padrão</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.newCategoryButton,
                  pressed && styles.newCategoryButtonPressed,
                ]}
                accessibilityRole="button"
                onPress={handleOpenCreate}
              >
                <PlusIcon size={20} color={BrandColors.white} />
                <Text style={styles.newCategoryButtonText}>Nova categoria</Text>
              </Pressable>
            </View>
          </View>

          {/* Chamada suave para seleção inicial caso o usuário ainda não tenha configurado a Página 3 */}
          {!hasCompletedInitialSelection && (
            <View style={styles.onboardingCallout}>
              <View style={styles.onboardingTextBlock}>
                <Text style={styles.onboardingTitle}>
                  Personalize suas categorias padrão iniciais
                </Text>
                <Text style={styles.onboardingSubtitle}>
                  Escolha no checklist quais categorias padrão da Empresa e Pessoais devem
                  aparecer nos seletores de lançamento e filtro.
                </Text>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.onboardingAction,
                  pressed && styles.onboardingActionPressed,
                ]}
                accessibilityRole="button"
                onPress={handleOpenChecklist}
              >
                <Text style={styles.onboardingActionText}>Abrir checklist inicial</Text>
              </Pressable>
            </View>
          )}

          {/* Abas principais: Empresa vs Pessoal */}
          <View style={styles.contextTabsBar} accessibilityRole="tablist">
            <Pressable
              style={({ pressed }) => [
                styles.contextTab,
                activeContext === 'COMPANY' && styles.contextTabActive,
                pressed && activeContext !== 'COMPANY' && styles.contextTabPressed,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeContext === 'COMPANY' }}
              onPress={() => setActiveContext('COMPANY')}
            >
              <BuildingIcon
                size={17}
                color={
                  activeContext === 'COMPANY'
                    ? BrandColors.white
                    : BrandColors.darkGreen
                }
              />
              <Text
                style={[
                  styles.contextTabText,
                  activeContext === 'COMPANY' && styles.contextTabTextActive,
                ]}
              >
                Empresa
              </Text>
              <View
                style={[
                  styles.contextTabCount,
                  activeContext === 'COMPANY' && styles.contextTabCountActive,
                ]}
              >
                <Text
                  style={[
                    styles.contextTabCountText,
                    activeContext === 'COMPANY' && styles.contextTabCountTextActive,
                  ]}
                >
                  {companyCategories.length}
                </Text>
              </View>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.contextTab,
                activeContext === 'PERSONAL' && styles.contextTabActive,
                pressed && activeContext !== 'PERSONAL' && styles.contextTabPressed,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeContext === 'PERSONAL' }}
              onPress={() => setActiveContext('PERSONAL')}
            >
              <UserIcon
                size={17}
                color={
                  activeContext === 'PERSONAL'
                    ? BrandColors.white
                    : BrandColors.darkGreen
                }
              />
              <Text
                style={[
                  styles.contextTabText,
                  activeContext === 'PERSONAL' && styles.contextTabTextActive,
                ]}
              >
                Pessoal
              </Text>
              <View
                style={[
                  styles.contextTabCount,
                  activeContext === 'PERSONAL' && styles.contextTabCountActive,
                ]}
              >
                <Text
                  style={[
                    styles.contextTabCountText,
                    activeContext === 'PERSONAL' && styles.contextTabCountTextActive,
                  ]}
                >
                  {personalCategories.length}
                </Text>
              </View>
            </Pressable>
          </View>

          {/* Resumo do contexto selecionado */}
          <View style={styles.summaryRow}>
            <View style={[styles.summaryCard, styles.summaryCardDark]}>
              <Text style={styles.summaryLabelLight}>
                Total em {getCategoryContextLabel(activeContext)}
              </Text>
              <Text style={styles.summaryValueLight}>{contextCategories.length}</Text>
              <Text style={styles.summaryNoteLight}>
                {activeStandardInContextCount + customInContextCount} ativas para lançamentos e
                filtros
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Categorias padrão ativas</Text>
              <Text style={styles.summaryValue}>
                {activeStandardInContextCount} de {totalStandardInContextCount}
              </Text>
              <Text style={styles.summaryNote}>
                Fixas do sistema · visibilidade configurável
              </Text>
            </View>

            <View style={[styles.summaryCard, styles.summaryCardLight]}>
              <Text style={styles.summaryLabelSoftDark}>Personalizadas</Text>
              <Text style={styles.summaryValue}>{customInContextCount}</Text>
              <Text style={styles.summaryNoteSoftDark}>
                Criadas por você neste contexto
              </Text>
            </View>
          </View>

          {/* Avisos de feedback ou erro */}
          {feedback && (
            <View
              style={[
                styles.banner,
                feedback.type === 'success' ? styles.bannerSuccess : styles.bannerError,
              ]}
              accessibilityRole="alert"
            >
              <Text
                style={[
                  styles.bannerText,
                  feedback.type === 'success'
                    ? styles.bannerTextSuccess
                    : styles.bannerTextError,
                ]}
              >
                {feedback.text}
              </Text>
              <Pressable
                style={styles.bannerClose}
                accessibilityRole="button"
                accessibilityLabel="Fechar aviso"
                onPress={() => setFeedback(null)}
              >
                <CloseIcon
                  size={16}
                  color={
                    feedback.type === 'success'
                      ? BrandColors.toReceiveText
                      : BrandColors.toPayText
                  }
                />
              </Pressable>
            </View>
          )}

          {error && (
            <View style={[styles.banner, styles.bannerError]} accessibilityRole="alert">
              <Text style={[styles.bannerText, styles.bannerTextError]}>{error}</Text>
              <Pressable
                style={styles.retryButton}
                accessibilityRole="button"
                onPress={() => {
                  void reloadCategories();
                }}
              >
                <Text style={styles.retryButtonText}>Tentar novamente</Text>
              </Pressable>
            </View>
          )}

          {/* Barra de busca e filtros por Tipo (Receita/Despesa) e Origem (Padrão/Personalizada) */}
          <View style={styles.toolbar}>
            <TextInput
              style={[styles.searchInput, isMenuInline && styles.searchInputCompact]}
              placeholder={`Buscar categoria em ${getCategoryContextLabel(activeContext)}`}
              placeholderTextColor="rgba(91, 102, 96, 0.8)"
              accessibilityLabel="Buscar categorias"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />

            <View style={styles.filterGroups}>
              <View style={styles.pillGroup}>
                {(
                  [
                    { key: 'ALL', label: 'Todos os tipos' },
                    { key: 'INCOME', label: 'Receita' },
                    { key: 'EXPENSE', label: 'Despesa' },
                  ] as const
                ).map((item) => {
                  const active = typeFilter === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      style={[styles.filterPill, active && styles.filterPillActive]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setTypeFilter(item.key)}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          active && styles.filterPillTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.pillGroup}>
                {(
                  [
                    { key: 'ALL', label: 'Todas' },
                    { key: 'STANDARD', label: 'Padrão' },
                    { key: 'CUSTOM', label: 'Personalizada' },
                  ] as const
                ).map((item) => {
                  const active = originFilter === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      style={[styles.filterPill, active && styles.filterPillActive]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setOriginFilter(item.key)}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          active && styles.filterPillTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          <Text style={styles.countText}>
            Exibindo {filteredCategories.length} de {contextCategories.length}{' '}
            {contextCategories.length === 1 ? 'categoria' : 'categorias'} em{' '}
            {getCategoryContextLabel(activeContext)}
          </Text>

          {/* Listagem / estados */}
          {isLoading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="large" color={BrandColors.darkGreen} />
              <Text style={styles.stateTitle}>Carregando categorias...</Text>
              <Text style={styles.stateSubtitle}>
                Aguarde enquanto buscamos suas categorias padrão e personalizadas.
              </Text>
            </View>
          ) : filteredCategories.length === 0 ? (
            <View style={styles.stateCard}>
              <View style={styles.emptyIconBadge}>
                <TagIcon size={26} color={BrandColors.darkGreen} />
              </View>
              <Text style={styles.stateTitle}>Nenhuma categoria encontrada</Text>
              <Text style={styles.stateSubtitle}>
                {hasActiveFilters
                  ? 'Nenhuma categoria corresponde aos filtros atuais neste contexto.'
                  : 'Crie uma categoria personalizada para organizar melhor seus lançamentos.'}
              </Text>

              <View style={styles.emptyActionsRow}>
                {hasActiveFilters && (
                  <Pressable
                    style={({ pressed }) => [
                      styles.clearFilterButton,
                      pressed && styles.clearFilterButtonPressed,
                    ]}
                    accessibilityRole="button"
                    onPress={handleResetFilters}
                  >
                    <Text style={styles.clearFilterButtonText}>Limpar filtros</Text>
                  </Pressable>
                )}

                <Pressable
                  style={({ pressed }) => [
                    styles.newCategoryButton,
                    pressed && styles.newCategoryButtonPressed,
                  ]}
                  accessibilityRole="button"
                  onPress={handleOpenCreate}
                >
                  <PlusIcon size={18} color={BrandColors.white} />
                  <Text style={styles.newCategoryButtonText}>Nova categoria</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.cardsGrid}>
              {filteredCategories.map((category) => (
                <CategoryCard
                  key={category.id}
                  category={category}
                  isTogglingVisibility={togglingId === category.id}
                  onEdit={handleOpenEdit}
                  onDelete={setDeletingCategory}
                  onToggleStandardVisibility={(selected) => {
                    void handleToggleStandardVisibility(selected);
                  }}
                />
              ))}
            </View>
          )}
        </ScrollView>
      </View>

      <CategoryFormModal
        visible={formModalVisible}
        category={editingCategory}
        defaultContext={activeContext}
        defaultTransactionType={typeFilter === 'INCOME' ? 'INCOME' : 'EXPENSE'}
        existingCategories={categories}
        onClose={handleCloseFormModal}
        onSubmit={handleSubmitForm}
      />

      <DeleteCategoryModal
        visible={deletingCategory !== null}
        category={deletingCategory}
        onClose={() => setDeletingCategory(null)}
        onConfirm={handleConfirmDelete}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BrandColors.lightGray,
  },
  safeAreaInline: {
    backgroundColor: BrandColors.darkGreen,
  },
  app: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    minWidth: 0,
  },
  appInline: {
    flexDirection: 'column',
  },
  scroll: {
    flex: 1,
    minWidth: 0,
    backgroundColor: BrandColors.lightGray,
  },
  principal: {
    paddingTop: 26,
    paddingHorizontal: 39,
    paddingBottom: 40,
    gap: 20,
  },
  principalCompact: {
    paddingTop: 24,
    paddingHorizontal: 16,
    paddingBottom: 32,
  },

  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
  },
  headerText: {
    flexShrink: 1,
    minWidth: 220,
  },
  title: {
    fontFamily: FontFamily.title,
    fontSize: 30,
    lineHeight: 30 * 1.25,
    color: BrandColors.darkGreen,
  },
  subtitle: {
    marginTop: 3,
    fontFamily: FontFamily.body,
    fontSize: 15,
    color: BrandColors.textSoft,
  },
  headerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
  },
  headerActionsCompact: {
    width: '100%',
  },
  checklistButton: {
    height: 43,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  checklistButtonPressed: {
    backgroundColor: '#F3F6F1',
  },
  checklistButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.darkGreen,
  },
  newCategoryButton: {
    height: 43,
    paddingHorizontal: 20,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: BrandColors.darkGreen,
  },
  newCategoryButtonPressed: {
    backgroundColor: BrandColors.greenHover,
  },
  newCategoryButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 15,
    color: BrandColors.white,
  },

  onboardingCallout: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: BrandColors.lightGreen,
    backgroundColor: '#EEF6EB',
  },
  onboardingTextBlock: {
    flex: 1,
    minWidth: 240,
    gap: 4,
  },
  onboardingTitle: {
    fontFamily: FontFamily.title,
    fontSize: 16,
    color: BrandColors.darkGreen,
  },
  onboardingSubtitle: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 19,
    color: BrandColors.text,
  },
  onboardingAction: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: BrandColors.darkGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onboardingActionPressed: {
    backgroundColor: BrandColors.greenHover,
  },
  onboardingActionText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.white,
  },

  contextTabsBar: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    padding: 5,
    borderRadius: 14,
    backgroundColor: BrandColors.white,
    gap: 6,
  },
  contextTab: {
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  contextTabActive: {
    backgroundColor: BrandColors.darkGreen,
  },
  contextTabPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  contextTabText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.darkGreen,
  },
  contextTabTextActive: {
    color: BrandColors.white,
  },
  contextTabCount: {
    minWidth: 24,
    height: 22,
    paddingHorizontal: 7,
    borderRadius: 999,
    backgroundColor: BrandColors.lightGray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextTabCountActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  contextTabCountText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: BrandColors.darkGreen,
  },
  contextTabCountTextActive: {
    color: BrandColors.white,
  },

  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 19,
  },
  summaryCard: {
    flexGrow: 1,
    flexBasis: 220,
    minWidth: 0,
    minHeight: 108,
    padding: 20,
    borderRadius: 18,
    backgroundColor: BrandColors.white,
    gap: 6,
    justifyContent: 'center',
  },
  summaryCardDark: {
    backgroundColor: BrandColors.darkGreen,
  },
  summaryCardLight: {
    backgroundColor: BrandColors.lightGreen,
  },
  summaryLabel: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  summaryLabelLight: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: 'rgba(232, 234, 229, 0.85)',
  },
  summaryLabelSoftDark: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: 'rgba(14, 42, 32, 0.78)',
  },
  summaryValue: {
    fontFamily: FontFamily.title,
    fontSize: 22,
    lineHeight: 28,
    color: BrandColors.text,
  },
  summaryValueLight: {
    fontFamily: FontFamily.title,
    fontSize: 26,
    lineHeight: 32,
    color: BrandColors.white,
  },
  summaryNote: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  summaryNoteLight: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: 'rgba(232, 234, 229, 0.8)',
  },
  summaryNoteSoftDark: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: 'rgba(14, 42, 32, 0.75)',
  },

  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  bannerSuccess: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  bannerError: {
    backgroundColor: BrandColors.toPayBg,
  },
  bannerText: {
    flex: 1,
    fontFamily: FontFamily.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
  },
  bannerTextSuccess: {
    color: BrandColors.toReceiveText,
  },
  bannerTextError: {
    color: BrandColors.toPayText,
  },
  bannerClose: {
    padding: 4,
  },
  retryButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: BrandColors.white,
  },
  retryButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.toPayText,
  },

  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  searchInput: {
    width: 300,
    maxWidth: '100%',
    height: 42,
    paddingHorizontal: 15,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    borderRadius: 12,
    backgroundColor: BrandColors.white,
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: BrandColors.text,
  },
  searchInputCompact: {
    width: '100%',
  },
  filterGroups: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  pillGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    padding: 4,
    borderRadius: 12,
    backgroundColor: BrandColors.white,
    gap: 4,
  },
  filterPill: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: BrandColors.darkGreen,
  },
  filterPillText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: BrandColors.textSoft,
  },
  filterPillTextActive: {
    fontFamily: FontFamily.bodyBold,
    color: BrandColors.white,
  },
  countText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: BrandColors.textSoft,
    marginTop: -6,
  },

  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },

  stateCard: {
    borderRadius: 20,
    paddingVertical: 44,
    paddingHorizontal: 24,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
    gap: 12,
  },
  emptyIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: BrandColors.toReceiveBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: {
    fontFamily: FontFamily.title,
    fontSize: 20,
    color: BrandColors.darkGreen,
    textAlign: 'center',
  },
  stateSubtitle: {
    maxWidth: 440,
    fontFamily: FontFamily.body,
    fontSize: 14,
    lineHeight: 20,
    color: BrandColors.textSoft,
    textAlign: 'center',
  },
  emptyActionsRow: {
    marginTop: 4,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  clearFilterButton: {
    height: 43,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearFilterButtonPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  clearFilterButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.darkGreen,
  },
});
