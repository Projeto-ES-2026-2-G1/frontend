import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  BottomSheetModal,
  FilterChipRow,
  PickerSheet,
  PickerTrigger,
  PrimaryButton,
  TextField,
  type FilterChipOption,
  type PickerOption,
} from '@shared/components';
import { colors, FontFamily } from '@shared/constants';
import { AccountPickerMobile } from '@features/accounts/components/mobile/account-picker';
import { CategoryPickerMobile } from '@features/categories/components/mobile/category-picker';
import type { Company } from '@features/companies/types';
import type { TransactionContext, TransactionFilterType } from '../../types';
import {
  formatDateInputMask,
  formatDatePtBr,
  getCurrentMonthRange,
  getLastDaysRange,
  getPreviousMonthRange,
  validateDateRange,
} from '../../validation';

export type PeriodPreset =
  | 'ALL'
  | 'THIS_MONTH'
  | 'LAST_30_DAYS'
  | 'PREV_MONTH'
  | 'CUSTOM';

const PERIOD_OPTIONS: readonly FilterChipOption<
  Exclude<PeriodPreset, 'CUSTOM'>
>[] = [
  { key: 'ALL', label: 'Tudo' },
  { key: 'THIS_MONTH', label: 'Este mês' },
  { key: 'LAST_30_DAYS', label: 'Últimos 30 dias' },
  { key: 'PREV_MONTH', label: 'Mês anterior' },
] as const;

const ALL_COMPANIES_SENTINEL = '__ALL_COMPANIES__';

export interface CashFlowFiltersState {
  periodPreset: PeriodPreset;
  startDateInput: string;
  endDateInput: string;
  categoryId: string;
  bankAccountId: string | null;
  companyId: string | null;
}

export interface CashFlowFiltersSheetMobileProps {
  visible: boolean;
  contextFilter: TransactionContext | 'ALL';
  typeFilter: TransactionFilterType;
  companies: Company[];
  filters: CashFlowFiltersState;
  onClose: () => void;
  onApply: (next: CashFlowFiltersState) => void;
  onResetAll: () => void;
}

export function CashFlowFiltersSheetMobile({
  visible,
  contextFilter,
  typeFilter,
  companies,
  filters,
  onClose,
  onApply,
  onResetAll,
}: CashFlowFiltersSheetMobileProps) {
  if (!visible) return null;

  return (
    <CashFlowFiltersSheetContent
      contextFilter={contextFilter}
      typeFilter={typeFilter}
      companies={companies}
      filters={filters}
      onClose={onClose}
      onApply={onApply}
      onResetAll={onResetAll}
    />
  );
}

type CashFlowFiltersSheetContentProps = Omit<
  CashFlowFiltersSheetMobileProps,
  'visible'
>;

function CashFlowFiltersSheetContent({
  contextFilter,
  typeFilter,
  companies,
  filters,
  onClose,
  onApply,
  onResetAll,
}: CashFlowFiltersSheetContentProps) {
  const [draft, setDraft] = useState<CashFlowFiltersState>(filters);
  const [companyPickerOpen, setCompanyPickerOpen] = useState(false);

  const dateValidation = useMemo(
    () => validateDateRange(draft.startDateInput, draft.endDateInput),
    [draft.endDateInput, draft.startDateInput]
  );

  const companyOptions = useMemo<PickerOption<string>[]>(
    () => [
      {
        value: ALL_COMPANIES_SENTINEL,
        label: 'Todas as empresas',
        subtitle: 'Exibir lançamentos de todas as empresas',
        icon: 'layers',
      },
      ...companies.map((company) => ({
        value: company.id,
        label: company.name,
        subtitle: company.tradeName ?? company.businessType ?? undefined,
        badge: company.isPrimary ? 'Principal' : undefined,
        icon: 'briefcase' as const,
      })),
    ],
    [companies]
  );

  const selectedCompany = useMemo(
    () =>
      draft.companyId
        ? companies.find((c) => c.id === draft.companyId) ?? null
        : null,
    [companies, draft.companyId]
  );

  function handleSelectPreset(preset: Exclude<PeriodPreset, 'CUSTOM'>) {
    if (preset === 'ALL') {
      setDraft((prev) => ({
        ...prev,
        periodPreset: 'ALL',
        startDateInput: '',
        endDateInput: '',
      }));
      return;
    }

    const range =
      preset === 'THIS_MONTH'
        ? getCurrentMonthRange()
        : preset === 'LAST_30_DAYS'
          ? getLastDaysRange(30)
          : getPreviousMonthRange();

    setDraft((prev) => ({
      ...prev,
      periodPreset: preset,
      startDateInput: formatDatePtBr(range.startDate),
      endDateInput: formatDatePtBr(range.endDate),
    }));
  }

  function handleChangeDate(field: 'startDateInput' | 'endDateInput', value: string) {
    const masked = formatDateInputMask(value);
    setDraft((prev) => {
      const next = { ...prev, [field]: masked };
      const isEmpty = !next.startDateInput.trim() && !next.endDateInput.trim();
      return {
        ...next,
        periodPreset: isEmpty ? 'ALL' : 'CUSTOM',
      };
    });
  }

  function handleApply() {
    if (dateValidation.error) return;
    onApply(draft);
    onClose();
  }

  function handleReset() {
    onResetAll();
    onClose();
  }

  const categoryTransactionType =
    typeFilter === 'INCOME' || typeFilter === 'EXPENSE' ? typeFilter : 'ALL';

  return (
    <>
      <BottomSheetModal
        visible
        onClose={onClose}
        title="Filtros avançados"
        subtitle="Combine período, categoria, conta e empresa."
        footer={
          <View style={styles.footerRow}>
            <PrimaryButton
              title="Limpar filtros"
              variant="outline"
              onPress={handleReset}
              style={styles.footerButton}
            />
            <PrimaryButton
              title="Aplicar filtros"
              disabled={Boolean(dateValidation.error)}
              onPress={handleApply}
              style={styles.footerButtonPrimary}
            />
          </View>
        }
      >
        <View style={styles.sectionBlock}>
          <Text style={styles.fieldLabel}>Período</Text>
          <FilterChipRow
            options={PERIOD_OPTIONS}
            value={draft.periodPreset === 'CUSTOM' ? 'ALL' : draft.periodPreset}
            onChange={handleSelectPreset}
          />
        </View>

        <View style={styles.dateRow}>
          <TextField
            label="De"
            placeholder="DD/MM/AAAA"
            value={draft.startDateInput}
            onChangeText={(text) => handleChangeDate('startDateInput', text)}
            keyboardType="number-pad"
            maxLength={10}
            containerStyle={styles.halfField}
          />
          <TextField
            label="Até"
            placeholder="DD/MM/AAAA"
            value={draft.endDateInput}
            onChangeText={(text) => handleChangeDate('endDateInput', text)}
            keyboardType="number-pad"
            maxLength={10}
            containerStyle={styles.halfField}
          />
        </View>

        {dateValidation.error ? (
          <Text style={styles.dateError}>{dateValidation.error}</Text>
        ) : null}

        <CategoryPickerMobile
          label="Categoria"
          value={draft.categoryId}
          onChange={(categoryId) =>
            setDraft((prev) => ({ ...prev, categoryId }))
          }
          context={contextFilter}
          transactionType={categoryTransactionType}
          includeAllOption
          allOptionLabel="Todas as categorias"
        />

        <AccountPickerMobile
          label="Conta financeira"
          value={draft.bankAccountId}
          onChange={(bankAccountId) =>
            setDraft((prev) => ({ ...prev, bankAccountId }))
          }
          context={contextFilter}
          companyId={draft.companyId}
          includeAllOption
          allOptionLabel="Todas as contas"
          onBeforeNavigate={onClose}
        />

        {contextFilter !== 'PERSONAL' && companies.length > 0 ? (
          <PickerTrigger
            label="Empresa"
            valueText={selectedCompany?.name ?? 'Todas as empresas'}
            icon="briefcase"
            onPress={() => setCompanyPickerOpen(true)}
          />
        ) : null}
      </BottomSheetModal>

      <PickerSheet
        visible={companyPickerOpen}
        onClose={() => setCompanyPickerOpen(false)}
        title="Filtrar por empresa"
        options={companyOptions}
        selectedValue={draft.companyId ?? ALL_COMPANIES_SENTINEL}
        onSelect={(selected) =>
          setDraft((prev) => ({
            ...prev,
            companyId: selected === ALL_COMPANIES_SENTINEL ? null : selected,
          }))
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  sectionBlock: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: colors.primary,
    marginBottom: 8,
  },
  dateRow: {
    flexDirection: 'row',
    gap: 10,
  },
  halfField: {
    flex: 1,
  },
  dateError: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.danger,
    marginTop: -10,
    marginBottom: 14,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  footerButton: {
    flex: 1,
  },
  footerButtonPrimary: {
    flex: 1.3,
  },
});
