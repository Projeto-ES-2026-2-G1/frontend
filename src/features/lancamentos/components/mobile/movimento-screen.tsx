import React, { useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useCategories } from '@features/categories/context';
import type { CategoryContext } from '@features/categories/types';
import { useContas } from '@features/contas/hooks/use-contas';
import { aplicarMovimentoNaConta } from '@features/contas/service/contas.service';
import type { Conta } from '@features/contas/types/contas';
import { useTransactions } from '@features/transactions/context';
import { getTransactionErrorMessage } from '@features/transactions/service';
import type { TransactionPayload } from '@features/transactions/types';
import { TRANSACTION_DESCRIPTION_MAX_LENGTH } from '@features/transactions/validation';
import {
  FormScreenLayout,
  OptionSelect,
  PrimaryButton,
  TextField,
} from '@shared/components';
import { colors, FontFamily } from '@shared/constants';
import {
  maskCurrency,
  maskDate,
  parseCurrency,
  toIsoDate,
} from '@shared/utils/masks';
import { FORMAS_PAGAMENTO } from '../../constants';
import { useMovimentoForm } from '../../hooks/use-movimento-form';
import type { TipoMovimento } from '../../types/lancamentos';

const NO_CONTAS: Conta[] = [];

const FORMA_OPTIONS = FORMAS_PAGAMENTO.map((f) => ({ key: f, label: f }));

const CONFIG: Record<
  TipoMovimento,
  { title: string; submitLabel: string; descricaoPlaceholder: string }
> = {
  despesa: {
    title: 'Registrar despesa',
    submitLabel: 'Registrar lançamento',
    descricaoPlaceholder: 'Ex: Pagamento de funcionários',
  },
  receita: {
    title: 'Registrar receita',
    submitLabel: 'Registrar lançamento',
    descricaoPlaceholder: 'Ex: Venda de produtos',
  },
};

export interface MovimentoScreenMobileProps {
  tipo: TipoMovimento;
  onBack?: () => void;
  onSuccess?: () => void;
}

export function MovimentoScreenMobile({
  tipo,
  onBack,
  onSuccess,
}: MovimentoScreenMobileProps) {
  const queryClient = useQueryClient();
  const config = CONFIG[tipo];
  const form = useMovimentoForm();
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();

  const { getSelectableCategories } = useCategories();
  const { createTransaction } = useTransactions();
  const { data: contasData } = useContas();
  const contas = contasData ?? NO_CONTAS;

  const transactionType = tipo === 'receita' ? 'INCOME' : 'EXPENSE';

  const selectedConta = useMemo(
    () => contas.find((c) => c.id === form.values.contaId) ?? null,
    [contas, form.values.contaId],
  );

  const selectedContext: CategoryContext | null = selectedConta
    ? selectedConta.tipo === 'Empresarial'
      ? 'COMPANY'
      : 'PERSONAL'
    : null;

  const categorias = useMemo(
    () =>
      getSelectableCategories({
        transactionType,
        context: selectedContext ?? 'ALL',
      }),
    [getSelectableCategories, transactionType, selectedContext],
  );

  const selectedCategory = useMemo(
    () => categorias.find((c) => c.id === form.values.categoriaId) ?? null,
    [categorias, form.values.categoriaId],
  );

  const contaOptions = useMemo(
    () => contas.map((c) => ({ key: c.id, label: c.nome })),
    [contas],
  );

  const categoriaOptions = useMemo(
    () =>
      categorias.map((c) => ({
        key: c.id,
        label: selectedContext
          ? c.name
          : `${c.name} (${c.context === 'COMPANY' ? 'Empresa' : 'Pessoal'})`,
      })),
    [categorias, selectedContext],
  );

  const contaPlaceholder =
    contas.length === 0 ? 'Nenhuma conta cadastrada' : 'Selecionar';
  const contaEmptyText =
    'Nenhuma conta cadastrada. Adicione uma conta para registrar lançamentos.';

  function handleSelectConta(contaId: string) {
    form.setField('contaId', contaId);
    const nextConta = contas.find((c) => c.id === contaId);
    if (!nextConta || !form.values.categoriaId) return;
    const nextContext: CategoryContext =
      nextConta.tipo === 'Empresarial' ? 'COMPANY' : 'PERSONAL';
    const currentCat = getSelectableCategories({ transactionType }).find(
      (c) => c.id === form.values.categoriaId,
    );
    if (currentCat && currentCat.context !== nextContext) {
      form.setField('categoriaId', null);
    }
  }

  async function handleSubmit() {
    form.markSubmitted();
    setSubmitError(undefined);
    if (!form.isValid || !selectedConta || !selectedCategory || !selectedContext) {
      return;
    }

    const amount = parseCurrency(form.values.valor);
    const payload: TransactionPayload = {
      type: transactionType,
      amount,
      date: toIsoDate(form.values.data),
      description: form.values.descricao.trim(),
      category: selectedCategory.name,
      categoryType: selectedCategory.origin,
      context: selectedContext,
      bankAccountId: selectedConta.id,
      paymentMethod: tipo === 'despesa' ? form.values.formaPagamento ?? null : null,
    };

    setLoading(true);
    try {
      await createTransaction(payload);
      aplicarMovimentoNaConta(
        selectedConta.id,
        tipo === 'receita' ? amount : -amount,
      );
      await queryClient.invalidateQueries({ queryKey: ['contas'] });
      onSuccess?.();
    } catch (error) {
      setSubmitError(getTransactionErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <FormScreenLayout title={config.title} onBack={onBack}>
      <TextField
        label="Valor"
        placeholder="R$ 0,00"
        keyboardType="number-pad"
        {...form.bind('valor', maskCurrency)}
      />
      <TextField
        label="Data"
        placeholder="DD/MM/AAAA"
        keyboardType="number-pad"
        maxLength={10}
        {...form.bind('data', maskDate)}
      />

      <OptionSelect
        label="Conta"
        icon="credit-card"
        options={contaOptions}
        value={form.values.contaId}
        onChange={handleSelectConta}
        placeholder={contaPlaceholder}
        emptyText={contaEmptyText}
        error={form.showError('contaId')}
      />
      <OptionSelect
        label="Categoria"
        icon="tag"
        options={categoriaOptions}
        value={form.values.categoriaId}
        onChange={(key) => form.setField('categoriaId', key)}
        emptyText="Nenhuma categoria disponível."
        error={form.showError('categoriaId')}
      />

      <TextField
        label="Descrição"
        placeholder={config.descricaoPlaceholder}
        maxLength={TRANSACTION_DESCRIPTION_MAX_LENGTH}
        {...form.bind('descricao')}
      />

      {tipo === 'despesa' && (
        <OptionSelect
          label="Forma de pagamento (opcional)"
          icon="dollar-sign"
          options={FORMA_OPTIONS}
          value={form.values.formaPagamento}
          onChange={(key) => form.setField('formaPagamento', key)}
        />
      )}

      {submitError ? <Text style={styles.submitError}>{submitError}</Text> : null}

      <PrimaryButton
        title={config.submitLabel}
        onPress={handleSubmit}
        loading={loading}
      />
    </FormScreenLayout>
  );
}

export default MovimentoScreenMobile;

const styles = StyleSheet.create({
  submitError: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.danger,
    textAlign: 'center',
    marginBottom: 12,
  },
});
