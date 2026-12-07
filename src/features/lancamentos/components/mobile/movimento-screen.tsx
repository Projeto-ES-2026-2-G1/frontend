import React, { useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useContas } from '@features/contas/hooks/use-contas';
import type { Conta } from '@features/contas/types/contas';
import {
  FormScreenLayout,
  OptionSelect,
  PrimaryButton,
  TextField,
} from '@shared/components';
import { colors, FontFamily } from '@shared/constants';
import { maskCurrency, maskDate } from '@shared/utils/masks';
import { FORMAS_PAGAMENTO } from '../../constants';
import { buildNovoLancamento } from '../../form';
import { useMovimentoForm } from '../../hooks/use-movimento-form';
import { useCategorias, useCreateLancamento } from '../../hooks/use-lancamentos';
import type { Categoria, TipoMovimento } from '../../types/lancamentos';

const NO_CONTAS: Conta[] = [];
const NO_CATEGORIAS: Categoria[] = [];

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
  transferencia: {
    title: 'Transferência',
    submitLabel: 'Registrar transferência',
    descricaoPlaceholder: 'Ex: Retirada emergencial',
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
  const config = CONFIG[tipo];
  const form = useMovimentoForm(tipo);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();
  const { mutateAsync: createLancamento } = useCreateLancamento();

  const { data: contasData } = useContas();
  const contas = contasData ?? NO_CONTAS;
  const { data: categoriasData } = useCategorias();
  const categorias = categoriasData ?? NO_CATEGORIAS;

  const contaOptions = useMemo(
    () => contas.map((c) => ({ key: c.id, label: c.nome })),
    [contas],
  );
  // A conta de destino não pode ser a de origem.
  const destinoOptions = useMemo(
    () => contaOptions.filter((o) => o.key !== form.values.contaId),
    [contaOptions, form.values.contaId],
  );
  const categoriaOptions = useMemo(
    () =>
      categorias
        .filter((c) => c.tipo === tipo)
        .map((c) => ({ key: c.id, label: c.nome })),
    [categorias, tipo],
  );

  const contaPlaceholder =
    contas.length === 0 ? 'Nenhuma conta cadastrada' : 'Selecionar';
  const contaEmptyText =
    'Nenhuma conta cadastrada. Adicione uma conta para registrar lançamentos.';

  async function handleSubmit() {
    form.markSubmitted();
    setSubmitError(undefined);
    if (!form.isValid) return;

    const novo = buildNovoLancamento(tipo, form.values);
    if (!novo) return;

    setLoading(true);
    try {
      await createLancamento(novo);
      onSuccess?.();
    } catch {
      setSubmitError('Não foi possível registrar. Tente novamente.');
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

      {tipo === 'transferencia' ? (
        <>
          <OptionSelect
            label="Conta origem"
            icon="credit-card"
            options={contaOptions}
            value={form.values.contaId}
            onChange={(key) => form.setField('contaId', key)}
            placeholder={contaPlaceholder}
            emptyText={contaEmptyText}
            error={form.showError('contaId')}
          />
          <OptionSelect
            label="Conta destino"
            icon="credit-card"
            options={destinoOptions}
            value={form.values.contaDestinoId}
            onChange={(key) => form.setField('contaDestinoId', key)}
            placeholder={contaPlaceholder}
            emptyText={contaEmptyText}
            error={form.showError('contaDestinoId')}
          />
        </>
      ) : (
        <>
          <OptionSelect
            label="Conta"
            icon="credit-card"
            options={contaOptions}
            value={form.values.contaId}
            onChange={(key) => form.setField('contaId', key)}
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
        </>
      )}

      <TextField
        label="Descrição"
        placeholder={config.descricaoPlaceholder}
        maxLength={200}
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