import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  FeedbackBanner,
  Logo,
  LogoText,
  PrimaryButton,
} from '@shared/components';
import { colors, FontFamily, radius, shadow } from '@shared/constants';
import { useIsLoggedIn } from '@features/auth';
import { buildStandardCategoryKey } from '../../constants';
import { useCategories } from '../../context';
import { getCategoryErrorMessage } from '../../service';
import type { Category } from '../../types';
import { getCategoryTransactionTypeLabel } from '../../validation';

function getCategoryStableKey(category: Category): string {
  return (
    category.standardKey ??
    buildStandardCategoryKey(category.context, category.name)
  );
}

interface ChecklistGroupCardProps {
  title: string;
  subtitle: string;
  icon: keyof typeof Feather.glyphMap;
  categories: Category[];
  selectedKeySet: Set<string>;
  disabled: boolean;
  onToggleKey: (key: string) => void;
  onSelectAll: () => void;
  onClearAll: () => void;
}

function ChecklistGroupCard({
  title,
  subtitle,
  icon,
  categories,
  selectedKeySet,
  disabled,
  onToggleKey,
  onSelectAll,
  onClearAll,
}: ChecklistGroupCardProps) {
  const selectedCount = categories.filter((item) =>
    selectedKeySet.has(getCategoryStableKey(item))
  ).length;
  const allSelected =
    categories.length > 0 && selectedCount === categories.length;

  return (
    <View style={styles.groupCard}>
      <View style={styles.groupHeader}>
        <View style={styles.groupIconWrap}>
          <Feather name={icon} size={18} color={colors.primary} />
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
        <TouchableOpacity
          disabled={disabled}
          onPress={allSelected ? onClearAll : onSelectAll}
          accessibilityRole="button"
        >
          <Text style={styles.groupToggleAll}>
            {allSelected ? 'Desmarcar todas' : 'Selecionar todas'}
          </Text>
        </TouchableOpacity>
      </View>

      {selectedCount === 0 ? (
        <View style={styles.groupWarning}>
          <Feather name="alert-triangle" size={14} color="#92400E" />
          <Text style={styles.groupWarningText}>
            Nenhuma categoria padrão selecionada neste grupo. Você ainda poderá
            criar categorias personalizadas ou reativá-las depois.
          </Text>
        </View>
      ) : null}

      <View style={styles.checklist}>
        {categories.map((category) => {
          const key = getCategoryStableKey(category);
          const checked = selectedKeySet.has(key);
          const isIncome = category.transactionType === 'INCOME';

          return (
            <TouchableOpacity
              key={category.id}
              style={[
                styles.checkItem,
                checked && styles.checkItemChecked,
              ]}
              disabled={disabled}
              onPress={() => onToggleKey(key)}
              activeOpacity={0.8}
              accessibilityRole="checkbox"
              accessibilityState={{ checked, disabled }}
            >
              <View
                style={[styles.checkbox, checked && styles.checkboxChecked]}
              >
                {checked ? (
                  <Feather name="check" size={14} color={colors.surface} />
                ) : null}
              </View>

              <Text
                style={[
                  styles.checkItemName,
                  !checked && styles.checkItemNameUnchecked,
                ]}
                numberOfLines={1}
              >
                {category.name}
              </Text>

              <View
                style={[
                  styles.typePill,
                  isIncome ? styles.typePillIncome : styles.typePillExpense,
                ]}
              >
                <Text
                  style={[
                    styles.typePillText,
                    isIncome
                      ? styles.typePillTextIncome
                      : styles.typePillTextExpense,
                  ]}
                >
                  {getCategoryTransactionTypeLabel(category.transactionType)}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Tela Mobile do checklist inicial de categorias padrão (`/selecao-categorias`, entrega F4.7 / #53).
 * Permite ao usuário escolher quais categorias padrão (Empresa e Pessoal) permanecem visíveis
 * nos seletores de lançamento e filtros.
 */
export function CategoryOnboardingScreenMobile() {
  const authenticated = useIsLoggedIn();
  const params = useLocalSearchParams<{ origem?: string }>();
  const cameFromManagement = params.origem === 'categorias';

  const {
    standardCategories,
    activeStandardKeys,
    isLoading,
    saveInitialSelection,
    completeInitialSelection,
  } = useCategories();

  const [draftSelectedKeys, setDraftSelectedKeys] = useState<string[] | null>(
    null
  );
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

  if (!authenticated) {
    return <Redirect href="/login" />;
  }

  function handleToggleKey(key: string) {
    setSaveError(null);
    setDraftSelectedKeys((prev) => {
      const base = prev ?? activeStandardKeys;
      return base.includes(key)
        ? base.filter((item) => item !== key)
        : [...base, key];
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
    if (isSaving) return;
    setIsSaving(true);
    setSaveError(null);

    try {
      await saveInitialSelection(selectedKeys, { completedOnboarding: true });
      router.replace(cameFromManagement ? '/categorias' : '/dashboard');
    } catch (error) {
      setSaveError(getCategoryErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSkipOrBack() {
    if (isSaving) return;
    if (cameFromManagement) {
      router.replace('/categorias');
      return;
    }

    setIsSaving(true);
    setSaveError(null);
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
    <SafeAreaView edges={['top']} style={styles.safe}>
      <StatusBar barStyle="dark-content" />

      {/* Cabeçalho institucional */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Logo size={36} />
          <LogoText size={22} />
        </View>
        <View style={styles.stepPill}>
          <Text style={styles.stepPillText}>
            {cameFromManagement ? 'Preferências' : 'Configuração inicial'}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.introCard}>
          <Text style={styles.title}>Escolha suas categorias padrão</Text>
          <Text style={styles.subtitle}>
            Marque as categorias que fazem sentido para a rotina da sua empresa
            e das suas finanças pessoais. Você poderá alterar isso a qualquer
            momento.
          </Text>
          <View style={styles.totalPill}>
            <Feather name="check-circle" size={14} color={colors.primary} />
            <Text style={styles.totalPillText}>
              {totalSelected} de {standardCategories.length} categorias padrão
              ativas
            </Text>
          </View>
        </View>

        {saveError ? (
          <FeedbackBanner
            variant="error"
            message={saveError}
            onDismiss={() => setSaveError(null)}
          />
        ) : null}

        {isLoading && standardCategories.length === 0 ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.loadingText}>
              Carregando categorias padrão...
            </Text>
          </View>
        ) : (
          <>
            <ChecklistGroupCard
              title="Categorias da Empresa"
              subtitle="Receitas e despesas do dia a dia do seu MEI"
              icon="briefcase"
              categories={companyStandard}
              selectedKeySet={selectedKeySet}
              disabled={isSaving}
              onToggleKey={handleToggleKey}
              onSelectAll={() => handleSelectAll(companyStandard)}
              onClearAll={() => handleClearAll(companyStandard)}
            />

            <ChecklistGroupCard
              title="Categorias Pessoais"
              subtitle="Despesas e organização financeira pessoal"
              icon="user"
              categories={personalStandard}
              selectedKeySet={selectedKeySet}
              disabled={isSaving}
              onToggleKey={handleToggleKey}
              onSelectAll={() => handleSelectAll(personalStandard)}
              onClearAll={() => handleClearAll(personalStandard)}
            />
          </>
        )}
      </ScrollView>

      <SafeAreaView edges={['bottom']} style={styles.footer}>
        <PrimaryButton
          title={
            cameFromManagement ? 'Voltar para categorias' : 'Pular por agora'
          }
          variant="outline"
          disabled={isSaving}
          onPress={() => {
            void handleSkipOrBack();
          }}
          style={styles.footerSecondary}
        />
        <PrimaryButton
          title={
            cameFromManagement ? 'Salvar preferências' : 'Salvar e continuar'
          }
          loading={isSaving}
          onPress={() => {
            void handleSave();
          }}
          style={styles.footerPrimary}
        />
      </SafeAreaView>
    </SafeAreaView>
  );
}

export default CategoryOnboardingScreenMobile;

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.primaryTint,
  },
  stepPillText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
    color: colors.primary,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 24,
    gap: 16,
  },
  introCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 18,
    gap: 8,
    ...shadow,
  },
  title: {
    fontFamily: FontFamily.title,
    fontSize: 22,
    color: colors.primary,
  },
  subtitle: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
  },
  totalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.primaryTint,
  },
  totalPillText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.primary,
  },
  loadingCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    ...shadow,
  },
  loadingText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: colors.textMuted,
  },
  groupCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 16,
    gap: 12,
    ...shadow,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  groupIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupTitleBlock: {
    flex: 1,
    gap: 2,
  },
  groupTitle: {
    fontFamily: FontFamily.title,
    fontSize: 17,
    color: colors.primary,
  },
  groupSubtitle: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: colors.textMuted,
  },
  groupMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  groupCounter: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.textMuted,
  },
  groupToggleAll: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.primary,
  },
  groupWarning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: radius.sm + 2,
    backgroundColor: '#FEF3C7',
  },
  groupWarningText: {
    flex: 1,
    fontFamily: FontFamily.body,
    fontSize: 12,
    lineHeight: 17,
    color: '#92400E',
  },
  checklist: {
    gap: 8,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  checkItemChecked: {
    borderColor: colors.primarySoft,
    backgroundColor: '#F4FAF2',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  checkItemName: {
    flex: 1,
    fontFamily: FontFamily.bodyMedium,
    fontSize: 14,
    color: colors.text,
  },
  checkItemNameUnchecked: {
    color: colors.textMuted,
  },
  typePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  typePillIncome: {
    backgroundColor: colors.primaryTint,
  },
  typePillExpense: {
    backgroundColor: colors.dangerTint,
  },
  typePillText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 10,
  },
  typePillTextIncome: {
    color: colors.success,
  },
  typePillTextExpense: {
    color: colors.danger,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerSecondary: {
    flex: 1,
  },
  footerPrimary: {
    flex: 1.3,
  },
});
