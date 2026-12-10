import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandColors, FontFamily } from '@shared';
import { useResponsive } from '@shared/hooks';
import { useIsLoggedIn } from '@features/auth';
import { buildStandardCategoryKey } from '../../constants';
import { useCategories } from '../../context';
import { getCategoryErrorMessage } from '../../service';
import type { Category, CategoryContext } from '../../types';
import { getCategoryTransactionTypeLabel } from '../../validation';
import {
  BuildingIcon,
  CheckIcon,
  TagIcon,
  UserIcon,
} from './icons';

const BRAND = 'Gestão na Mão';

function getCategoryStableKey(category: Category): string {
  return (
    category.standardKey ?? buildStandardCategoryKey(category.context, category.name)
  );
}

interface ChecklistGroupCardProps {
  title: string;
  subtitle: string;
  context: CategoryContext;
  categories: Category[];
  selectedKeys: Set<string>;
  disabled: boolean;
  onToggleKey: (key: string) => void;
  onSelectAll: (categories: Category[]) => void;
  onClearAll: (categories: Category[]) => void;
}

function ChecklistGroupCard({
  title,
  subtitle,
  context,
  categories,
  selectedKeys,
  disabled,
  onToggleKey,
  onSelectAll,
  onClearAll,
}: ChecklistGroupCardProps) {
  const selectedCount = categories.filter((item) =>
    selectedKeys.has(getCategoryStableKey(item))
  ).length;
  const allSelected = categories.length > 0 && selectedCount === categories.length;

  return (
    <View style={styles.groupCard}>
      <View style={styles.groupHeader}>
        <View style={styles.groupTitleRow}>
          <View style={styles.groupIconBadge}>
            {context === 'COMPANY' ? (
              <BuildingIcon size={18} color={BrandColors.darkGreen} />
            ) : (
              <UserIcon size={18} color={BrandColors.darkGreen} />
            )}
          </View>
          <View style={styles.groupTitleBlock}>
            <Text style={styles.groupTitle}>{title}</Text>
            <Text style={styles.groupSubtitle}>{subtitle}</Text>
          </View>
        </View>

        <View style={styles.groupMetaRow}>
          <Text style={styles.groupCounter}>
            {selectedCount} de {categories.length} selecionadas
          </Text>

          <Pressable
            style={({ pressed }) => [
              styles.groupActionLink,
              pressed && styles.groupActionLinkPressed,
            ]}
            accessibilityRole="button"
            disabled={disabled}
            onPress={() =>
              allSelected ? onClearAll(categories) : onSelectAll(categories)
            }
          >
            <Text style={styles.groupActionLinkText}>
              {allSelected ? 'Desmarcar todas' : 'Selecionar todas'}
            </Text>
          </Pressable>
        </View>
      </View>

      {selectedCount === 0 && (
        <View style={styles.emptySelectionHint}>
          <Text style={styles.emptySelectionHintText}>
            Nenhuma categoria padrão ativa neste contexto. Você ainda poderá criar categorias
            personalizadas na gestão de categorias.
          </Text>
        </View>
      )}

      <View style={styles.checklistGrid}>
        {categories.map((category) => {
          const key = getCategoryStableKey(category);
          const checked = selectedKeys.has(key);
          const isIncome = category.transactionType === 'INCOME';

          return (
            <Pressable
              key={category.id}
              style={({ pressed }) => [
                styles.checkItem,
                checked && styles.checkItemChecked,
                pressed && !disabled && styles.checkItemPressed,
              ]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked, disabled }}
              disabled={disabled}
              onPress={() => onToggleKey(key)}
            >
              <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                {checked && <CheckIcon size={13} color={BrandColors.white} />}
              </View>

              <View style={styles.checkItemTextBlock}>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.checkItemName,
                    !checked && styles.checkItemNameUnchecked,
                  ]}
                >
                  {category.name}
                </Text>
              </View>

              <View
                style={[
                  styles.typeTag,
                  isIncome ? styles.typeTagIncome : styles.typeTagExpense,
                ]}
              >
                <Text
                  style={[
                    styles.typeTagText,
                    isIncome ? styles.typeTagTextIncome : styles.typeTagTextExpense,
                  ]}
                >
                  {getCategoryTransactionTypeLabel(category.transactionType)}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Tela Web do checklist inicial de categorias padrão (`/selecao-categorias`, Página 3 do protótipo — F4.6).
 * Permite ao usuário escolher quais categorias padrão (Empresa e Pessoal) deseja manter
 * visíveis nos seletores de lançamento (#50) e filtro (#56).
 */
export function CategoryOnboardingScreen() {
  const loggedIn = useIsLoggedIn();
  const { isMenuInline } = useResponsive();
  const params = useLocalSearchParams<{ origem?: string }>();
  const cameFromManagement = params.origem === 'categorias';

  const {
    standardCategories,
    activeStandardKeys,
    isLoading,
    saveInitialSelection,
    completeInitialSelection,
  } = useCategories();

  const [draftSelectedKeys, setDraftSelectedKeys] = useState<string[] | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const selectedKeys = draftSelectedKeys ?? activeStandardKeys;

  const companyStandard = useMemo(
    () => standardCategories.filter((item) => item.context === 'COMPANY'),
    [standardCategories]
  );

  const personalStandard = useMemo(
    () => standardCategories.filter((item) => item.context === 'PERSONAL'),
    [standardCategories]
  );

  const selectedKeySet = useMemo(() => new Set(selectedKeys), [selectedKeys]);

  if (!loggedIn) {
    return <Redirect href="/login" />;
  }

  function handleToggleKey(key: string) {
    setSaveError(null);
    setDraftSelectedKeys((prev) => {
      const base = prev ?? activeStandardKeys;
      return base.includes(key) ? base.filter((item) => item !== key) : [...base, key];
    });
  }

  function handleSelectAll(group: Category[]) {
    setSaveError(null);
    const keysToAdd = group.map(getCategoryStableKey);
    setDraftSelectedKeys((prev) => {
      const base = prev ?? activeStandardKeys;
      return Array.from(new Set([...base, ...keysToAdd]));
    });
  }

  function handleClearAll(group: Category[]) {
    setSaveError(null);
    const keysToRemove = new Set(group.map(getCategoryStableKey));
    setDraftSelectedKeys((prev) => {
      const base = prev ?? activeStandardKeys;
      return base.filter((item) => !keysToRemove.has(item));
    });
  }

  async function handleSave() {
    setIsSaving(true);
    setSaveError(null);

    try {
      await saveInitialSelection(selectedKeys, { completedOnboarding: true });
      if (cameFromManagement) {
        router.replace('/categorias');
      } else {
        router.replace('/dashboard');
      }
    } catch (error) {
      setSaveError(getCategoryErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSkipOrCancel() {
    if (cameFromManagement) {
      router.replace('/categorias');
      return;
    }

    setIsSaving(true);
    try {
      await completeInitialSelection();
      router.replace('/dashboard');
    } catch (error) {
      setSaveError(getCategoryErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  const totalSelected = standardCategories.filter((item) =>
    selectedKeySet.has(getCategoryStableKey(item))
  ).length;

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Cabeçalho institucional */}
      <View style={[styles.topBar, isMenuInline && styles.topBarCompact]}>
        <View style={styles.brandRow}>
          <View style={styles.brandBadge}>
            <TagIcon size={18} color={BrandColors.darkGreen} />
          </View>
          <Text style={styles.brandTitle}>{BRAND}</Text>
        </View>

        <View style={styles.stepPill}>
          <Text style={styles.stepPillText}>
            {cameFromManagement
              ? 'Preferências · Categorias padrão'
              : 'Configuração inicial · Categorias'}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          isMenuInline && styles.contentCompact,
        ]}
        showsVerticalScrollIndicator
      >
        <View style={styles.container}>
          {/* Introdução */}
          <View style={styles.introCard}>
            <Text style={styles.title}>Escolha suas categorias padrão</Text>
            <Text style={styles.subtitle}>
              Marque quais categorias padrão de Empresa e Pessoal você deseja manter visíveis nos
              seletores de lançamento e filtros. Você poderá alterar essa escolha ou criar
              categorias personalizadas a qualquer momento na tela de Categorias.
            </Text>

            <View style={styles.totalSummaryPill}>
              <Text style={styles.totalSummaryText}>
                {totalSelected} de {standardCategories.length} categorias padrão ativas
              </Text>
            </View>
          </View>

          {saveError && (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={styles.errorBannerText}>{saveError}</Text>
            </View>
          )}

          {isLoading ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="large" color={BrandColors.darkGreen} />
              <Text style={styles.loadingText}>Carregando categorias padrão...</Text>
            </View>
          ) : (
            <View style={styles.groupsContainer}>
              <ChecklistGroupCard
                title="Categorias da Empresa"
                subtitle="Usadas nas movimentações comerciais e operacionais do seu negócio."
                context="COMPANY"
                categories={companyStandard}
                selectedKeys={selectedKeySet}
                disabled={isSaving}
                onToggleKey={handleToggleKey}
                onSelectAll={handleSelectAll}
                onClearAll={handleClearAll}
              />

              <ChecklistGroupCard
                title="Categorias Pessoais"
                subtitle="Usadas para controlar suas receitas e despesas pessoais separadamente."
                context="PERSONAL"
                categories={personalStandard}
                selectedKeys={selectedKeySet}
                disabled={isSaving}
                onToggleKey={handleToggleKey}
                onSelectAll={handleSelectAll}
                onClearAll={handleClearAll}
              />
            </View>
          )}

          {/* Barra de ações inferior */}
          <View style={styles.actionsBar}>
            <Pressable
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.secondaryButtonPressed,
              ]}
              accessibilityRole="button"
              disabled={isSaving}
              onPress={() => {
                void handleSkipOrCancel();
              }}
            >
              <Text style={styles.secondaryButtonText}>
                {cameFromManagement ? 'Voltar para categorias' : 'Pular por agora'}
              </Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && !isSaving && styles.primaryButtonPressed,
                isSaving && styles.primaryButtonDisabled,
              ]}
              accessibilityRole="button"
              disabled={isSaving}
              onPress={() => {
                void handleSave();
              }}
            >
              {isSaving && (
                <ActivityIndicator size="small" color={BrandColors.white} />
              )}
              <Text style={styles.primaryButtonText}>
                {isSaving
                  ? 'Salvando...'
                  : cameFromManagement
                    ? 'Salvar preferências'
                    : 'Salvar e continuar'}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BrandColors.lightGray,
  },
  topBar: {
    backgroundColor: BrandColors.darkGreen,
    paddingVertical: 16,
    paddingHorizontal: 32,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  topBarCompact: {
    paddingHorizontal: 16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: BrandColors.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontFamily: FontFamily.title,
    fontSize: 19,
    color: BrandColors.white,
  },
  stepPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  stepPillText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: BrandColors.white,
  },

  scroll: {
    flex: 1,
  },
  content: {
    paddingVertical: 28,
    paddingHorizontal: 28,
    alignItems: 'center',
  },
  contentCompact: {
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  container: {
    width: '100%',
    maxWidth: 1080,
    gap: 20,
  },

  introCard: {
    borderRadius: 20,
    padding: 24,
    backgroundColor: BrandColors.white,
    gap: 10,
  },
  title: {
    fontFamily: FontFamily.title,
    fontSize: 28,
    lineHeight: 34,
    color: BrandColors.darkGreen,
  },
  subtitle: {
    fontFamily: FontFamily.body,
    fontSize: 15,
    lineHeight: 22,
    color: BrandColors.textSoft,
  },
  totalSummaryPill: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: BrandColors.toReceiveBg,
  },
  totalSummaryText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.toReceiveText,
  },

  errorBanner: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: BrandColors.toPayBg,
  },
  errorBannerText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 14,
    color: BrandColors.toPayText,
  },

  loadingCard: {
    borderRadius: 20,
    paddingVertical: 44,
    paddingHorizontal: 24,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 15,
    color: BrandColors.textSoft,
  },

  groupsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
    alignItems: 'flex-start',
  },
  groupCard: {
    flexGrow: 1,
    flexBasis: 440,
    minWidth: 280,
    borderRadius: 20,
    padding: 22,
    backgroundColor: BrandColors.white,
    gap: 16,
  },
  groupHeader: {
    gap: 12,
  },
  groupTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  groupIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: BrandColors.toReceiveBg,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  groupTitleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  groupTitle: {
    fontFamily: FontFamily.title,
    fontSize: 19,
    color: BrandColors.darkGreen,
  },
  groupSubtitle: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 18,
    color: BrandColors.textSoft,
  },
  groupMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: BrandColors.lightGray,
  },
  groupCounter: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.text,
  },
  groupActionLink: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  groupActionLinkPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  groupActionLinkText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.darkGreen,
  },

  emptySelectionHint: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F8F4E8',
  },
  emptySelectionHintText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    lineHeight: 18,
    color: '#6E5516',
  },

  checklistGrid: {
    gap: 10,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: BrandColors.lightGray,
    backgroundColor: '#FAFBFA',
  },
  checkItemChecked: {
    borderColor: BrandColors.lightGreen,
    backgroundColor: '#F2F8F0',
  },
  checkItemPressed: {
    opacity: 0.88,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkboxChecked: {
    borderColor: BrandColors.darkGreen,
    backgroundColor: BrandColors.darkGreen,
  },
  checkItemTextBlock: {
    flex: 1,
    minWidth: 0,
  },
  checkItemName: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  checkItemNameUnchecked: {
    fontFamily: FontFamily.bodyMedium,
    color: BrandColors.textSoft,
  },
  typeTag: {
    paddingVertical: 3,
    paddingHorizontal: 9,
    borderRadius: 999,
  },
  typeTagIncome: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  typeTagExpense: {
    backgroundColor: BrandColors.toPayBg,
  },
  typeTagText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
  },
  typeTagTextIncome: {
    color: BrandColors.toReceiveText,
  },
  typeTagTextExpense: {
    color: BrandColors.toPayText,
  },

  actionsBar: {
    paddingTop: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
  },
  secondaryButton: {
    height: 46,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  secondaryButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  primaryButton: {
    height: 46,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: BrandColors.darkGreen,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonPressed: {
    backgroundColor: BrandColors.greenHover,
  },
  primaryButtonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 15,
    color: BrandColors.white,
  },
});
