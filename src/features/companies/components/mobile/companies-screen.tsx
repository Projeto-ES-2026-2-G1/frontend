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
  MobileAppShell,
  PrimaryButton,
  SearchBar,
} from '@shared/components';
import { colors, FontFamily, radius, shadow } from '@shared/constants';
import { formatCnpj } from '@shared/utils';
import { logOut, useIsLoggedIn } from '@features/auth';
import { useCompanies } from '../../context';
import { getCompanyErrorMessage } from '../../service';
import type { Company, CompanyPayload } from '../../types';
import { getCompanyBusinessTypeLabel } from '../../validation';
import { ActiveCompanyPickerMobile } from './active-company-picker';
import { CompanyCardMobile } from './company-card';
import { CompanyFormSheetMobile } from './company-form-sheet';

interface FeedbackMessage {
  variant: 'success' | 'error';
  text: string;
}

/**
 * Tela Mobile de gestão de múltiplas empresas (`/empresas`, entrega F4.3).
 * Rota protegida: sem sessão autenticada, redireciona para `/login`.
 */
export function CompaniesScreenMobile() {
  const authenticated = useIsLoggedIn();
  const {
    companies,
    activeCompany,
    primaryCompany,
    activeCompanyId,
    setActiveCompanyId,
    isLoading,
    error,
    reloadCompanies,
    createCompany,
    updateCompany,
    setPrimaryCompany,
  } = useCompanies();

  const [searchQuery, setSearchQuery] = useState('');
  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [updatingPrimaryId, setUpdatingPrimaryId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);

  const filteredCompanies = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return companies;

    const queryDigits = query.replace(/\D/g, '');

    return companies.filter((company) => {
      const textFields = [
        company.name,
        company.tradeName,
        getCompanyBusinessTypeLabel(company.businessType),
        company.cnpj ? formatCnpj(company.cnpj) : null,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (textFields.includes(query)) return true;
      if (queryDigits && company.cnpj?.includes(queryDigits)) return true;
      return false;
    });
  }, [companies, searchQuery]);

  if (!authenticated) {
    return <Redirect href="/login" />;
  }

  function handleOpenCreate() {
    setEditingCompany(null);
    setSheetVisible(true);
  }

  function handleOpenEdit(company: Company) {
    setEditingCompany(company);
    setSheetVisible(true);
  }

  function handleCloseSheet() {
    setSheetVisible(false);
    setEditingCompany(null);
  }

  async function handleSubmitForm(payload: CompanyPayload) {
    if (editingCompany) {
      await updateCompany(editingCompany.id, payload);
      setFeedback({
        variant: 'success',
        text: `Empresa "${payload.name}" atualizada com sucesso.`,
      });
      return;
    }

    await createCompany(payload);
    setFeedback({
      variant: 'success',
      text: `Empresa "${payload.name}" cadastrada com sucesso.`,
    });
  }

  function handleSelectActive(company: Company) {
    setActiveCompanyId(company.id);
    setFeedback({
      variant: 'success',
      text: `"${company.name}" agora é a empresa ativa.`,
    });
  }

  async function handleSetPrimary(company: Company) {
    setUpdatingPrimaryId(company.id);
    setFeedback(null);

    try {
      await setPrimaryCompany(company.id);
      setFeedback({
        variant: 'success',
        text: `"${company.name}" foi definida como empresa principal.`,
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        text: getCompanyErrorMessage(err),
      });
    } finally {
      setUpdatingPrimaryId(null);
    }
  }

  const totalNote =
    companies.length === 1
      ? '1 negócio vinculado'
      : `${companies.length} negócios vinculados`;

  const counterLabel =
    companies.length === 1
      ? `Exibindo ${filteredCompanies.length} de 1 empresa`
      : `Exibindo ${filteredCompanies.length} de ${companies.length} empresas`;

  return (
    <MobileAppShell
      activeDrawerKey="empresas"
      title="Empresas"
      subtitle="Defina a principal e escolha a ativa"
      activeCompanyName={activeCompany?.name}
      headerRight={
        <TouchableOpacity
          style={styles.addButton}
          onPress={handleOpenCreate}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Nova empresa"
        >
          <Feather name="plus" size={20} color={colors.surface} />
        </TouchableOpacity>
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
            title="Erro ao carregar empresas"
            message={error}
            actionLabel="Tentar novamente"
            onAction={() => {
              void reloadCompanies();
            }}
            style={styles.mx}
          />
        ) : null}

        {/* Resumo rápido */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.summaryRow}
        >
          <View style={[styles.summaryCard, styles.summaryCardDark]}>
            <Text style={styles.summaryLabelLight}>Empresas cadastradas</Text>
            <Text style={styles.summaryCountLight}>{companies.length}</Text>
            <Text style={styles.summaryNoteLight}>{totalNote}</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Empresa ativa</Text>
            <Text style={styles.summaryValue} numberOfLines={2}>
              {activeCompany?.name ?? 'Nenhuma'}
            </Text>
            <Text style={styles.summaryNote}>Em destaque na navegação</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Empresa principal</Text>
            <Text style={styles.summaryValue} numberOfLines={2}>
              {primaryCompany?.name ?? 'Nenhuma'}
            </Text>
            <Text style={styles.summaryNote}>Padrão da sua conta</Text>
          </View>
        </ScrollView>

        {companies.length > 1 ? (
          <ActiveCompanyPickerMobile
            showManageLink={false}
            onSelectCompany={(_id, name) =>
              setFeedback({
                variant: 'success',
                text: `"${name}" agora é a empresa ativa.`,
              })
            }
            style={styles.mx}
          />
        ) : null}

        {companies.length > 0 ? (
          <View style={[styles.searchSection, styles.mx]}>
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Buscar por nome, fantasia, tipo ou CNPJ"
            />
            <Text style={styles.counter}>{counterLabel}</Text>
          </View>
        ) : null}

        {isLoading && companies.length === 0 ? (
          <View style={[styles.stateCard, styles.mx]}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.stateSubtitle}>Carregando empresas...</Text>
          </View>
        ) : companies.length === 0 ? (
          <View style={[styles.stateCard, styles.mx]}>
            <View style={styles.stateIcon}>
              <Feather name="briefcase" size={24} color={colors.primary} />
            </View>
            <Text style={styles.stateTitle}>Nenhuma empresa cadastrada</Text>
            <Text style={styles.stateSubtitle}>
              Cadastre sua primeira empresa para organizar contas e lançamentos
              empresariais.
            </Text>
            <PrimaryButton
              title="Cadastrar primeira empresa"
              icon="plus"
              onPress={handleOpenCreate}
              style={styles.stateCta}
            />
          </View>
        ) : filteredCompanies.length === 0 ? (
          <View style={[styles.stateCard, styles.mx]}>
            <View style={styles.stateIcon}>
              <Feather name="search" size={22} color={colors.primary} />
            </View>
            <Text style={styles.stateTitle}>Nenhuma empresa encontrada</Text>
            <Text style={styles.stateSubtitle}>
              Nenhum negócio corresponde a &ldquo;{searchQuery.trim()}&rdquo;.
            </Text>
            <PrimaryButton
              title="Limpar busca"
              variant="outline"
              size="sm"
              onPress={() => setSearchQuery('')}
            />
          </View>
        ) : (
          <View style={[styles.list, styles.mx]}>
            {filteredCompanies.map((company) => (
              <CompanyCardMobile
                key={company.id}
                company={company}
                isActive={company.id === activeCompanyId}
                isUpdatingPrimary={updatingPrimaryId === company.id}
                disabled={Boolean(updatingPrimaryId)}
                onSelectActive={handleSelectActive}
                onSetPrimary={(item) => {
                  void handleSetPrimary(item);
                }}
                onEdit={handleOpenEdit}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <CompanyFormSheetMobile
        visible={sheetVisible}
        company={editingCompany}
        isFirstCompany={companies.length === 0}
        onClose={handleCloseSheet}
        onSubmit={handleSubmitForm}
      />
    </MobileAppShell>
  );
}

export default CompaniesScreenMobile;

const styles = StyleSheet.create({
  mx: {
    marginHorizontal: 20,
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
    gap: 16,
  },
  summaryRow: {
    paddingHorizontal: 20,
    gap: 12,
  },
  summaryCard: {
    width: 176,
    minHeight: 108,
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
  summaryCountLight: {
    fontFamily: FontFamily.title,
    fontSize: 28,
    color: colors.surface,
    marginVertical: 4,
  },
  summaryValue: {
    fontFamily: FontFamily.title,
    fontSize: 16,
    color: colors.text,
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
  searchSection: {
    gap: 8,
  },
  counter: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.textMuted,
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
  stateCta: {
    marginTop: 6,
    alignSelf: 'stretch',
  },
});
