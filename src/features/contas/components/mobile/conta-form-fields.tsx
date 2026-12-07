import React, { useMemo, useState } from 'react';
import { useCompanies } from '@features/dashboard/hooks/use-dashboard-data';
import type { Company } from '@features/dashboard/types/overview';
import {
  ActionSheet,
  SelectField,
  TextField,
  type ActionSheetOption,
} from '@shared/components';
import { maskCurrency } from '@shared/utils/masks';
import type { UseContaForm } from '../../hooks/use-conta-form';
import type { TipoConta } from '../../types/contas';

const NO_COMPANIES: Company[] = [];

const TIPO_OPTIONS: ActionSheetOption<TipoConta>[] = [
  { key: 'Pessoal', label: 'Pessoal', icon: 'user' },
  { key: 'Empresarial', label: 'Empresarial', icon: 'briefcase' },
];

export function ContaFormFields({ form }: { form: UseContaForm }) {
  const [tipoOpen, setTipoOpen] = useState(false);
  const [empresaOpen, setEmpresaOpen] = useState(false);

  const { data: companiesData } = useCompanies();
  const companies = companiesData ?? NO_COMPANIES;

  const empresaOptions = useMemo<ActionSheetOption<string>[]>(
    () =>
      companies.map((c) => ({
        key: c.id,
        label: c.isPrimary ? `${c.name} (principal)` : c.name,
        icon: 'briefcase',
      })),
    [companies],
  );
  const empresaNome = companies.find((c) => c.id === form.values.empresaId)?.name;

  return (
    <>
      <TextField
        label="Nome da conta"
        placeholder="Como você quer chamar sua conta"
        {...form.bind('nome')}
      />
      <TextField
        label="Saldo inicial"
        placeholder="R$ 0,00"
        keyboardType="number-pad"
        {...form.bind('saldo', maskCurrency)}
      />
      <TextField
        label="Instituição financeira (opcional)"
        placeholder="Nome da instituição bancária"
        {...form.bind('instituicao')}
      />
      <SelectField
        label="Tipo"
        value={form.values.tipo ?? undefined}
        error={form.showError('tipo')}
        onPress={() => setTipoOpen(true)}
      />
      {form.values.tipo === 'Empresarial' && (
        <SelectField
          label="Empresa"
          value={empresaNome}
          placeholder={
            companies.length === 0 ? 'Nenhuma empresa cadastrada' : 'Selecionar'
          }
          error={form.showError('empresaId')}
          onPress={() => setEmpresaOpen(true)}
        />
      )}

      <ActionSheet
        visible={tipoOpen}
        onClose={() => setTipoOpen(false)}
        title="Tipo da conta"
        options={TIPO_OPTIONS}
        selectedKey={form.values.tipo ?? undefined}
        onSelect={(tipo) => {
          form.selectTipo(tipo);
          setTipoOpen(false);
        }}
      />
      <ActionSheet
        visible={empresaOpen}
        onClose={() => setEmpresaOpen(false)}
        title="Empresa"
        options={empresaOptions}
        emptyText="Nenhuma empresa cadastrada. Cadastre uma empresa para criar contas empresariais."
        selectedKey={form.values.empresaId ?? undefined}
        onSelect={(empresaId) => {
          form.selectEmpresa(empresaId);
          setEmpresaOpen(false);
        }}
      />
    </>
  );
}