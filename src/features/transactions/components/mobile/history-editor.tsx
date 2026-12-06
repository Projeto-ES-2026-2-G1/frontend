import { useState } from 'react';
import { Text, View } from 'react-native';
import { PrimaryButton, SegmentedControl, TextField } from '@shared/components';
import { useCategories } from '@features/categories/context';
import { useAccounts } from '@features/accounts/context';
import { useTransactions } from '../../context';
import { getTransactionErrorMessage } from '../../service';
import type { FinancialTransaction, TransactionFormErrors, TransactionFormValues } from '../../types';
import {
  formatDateInputMask, hasTransactionFormErrors, sanitizePositiveAmountInput, toTransactionFormValues,
  toTransactionPayload, validateTransactionForm, TRANSACTION_DESCRIPTION_MAX_LENGTH, TRANSACTION_PAYMENT_METHOD_MAX_LENGTH,
} from '../../validation';
import { Chip, HistoryModal, s } from './history-controls';
import { compatibleCategories, validEditCategory } from './history-model';

export function HistoryEditor({ item, onClose }: { item: FinancialTransaction; onClose: () => void }) {
  const { categories } = useCategories();
  const { accounts } = useAccounts();
  const { updateTransaction, isMutating } = useTransactions();
  const [form, setForm] = useState(() => toTransactionFormValues(item));
  const [errors, setErrors] = useState<TransactionFormErrors>({});
  const [failure, setFailure] = useState('');
  const options = compatibleCategories(categories, form.context, form.type);
  const accountOptions = accounts.filter(a => a.context === form.context);
  function change(patch: Partial<TransactionFormValues>) {
    setForm(previous => ({ ...previous, ...patch }));
    setErrors({});
    setFailure('');
  }
  async function save() {
    const next = validateTransactionForm(form);
    if (!validEditCategory(form, item, categories)) next.category = 'Selecione uma categoria deste contexto e tipo.';
    if (!form.bankAccountId && form.context !== item.context && accountOptions.length) next.bankAccountId = 'Selecione uma conta deste contexto.';
    setErrors(next);
    if (hasTransactionFormErrors(next)) return;
    try {
      await updateTransaction(item, toTransactionPayload(form));
      onClose();
    } catch (cause) { setFailure(getTransactionErrorMessage(cause)); }
  }
  return <HistoryModal title="Editar lançamento" onClose={onClose} busy={isMutating}>
    <View pointerEvents={isMutating ? 'none' : 'auto'} style={s.section}>
      <Text style={s.label}>Tipo</Text>
      <SegmentedControl options={[{ key: 'INCOME', label: 'Receita' }, { key: 'EXPENSE', label: 'Despesa' }]}
        value={form.type} onChange={type => { if (type !== form.type) change({ type, category: '', paymentMethod: '' }); }} />
      <Text style={s.label}>Contexto</Text>
      <SegmentedControl options={[{ key: 'COMPANY', label: 'Empresa' }, { key: 'PERSONAL', label: 'Pessoal' }]}
        value={form.context} onChange={context => {
          if (context !== form.context) change({ context, category: '', bankAccountId: accounts.find(a => a.context === context)?.id ?? '' });
        }} />
      <View style={s.card}>
        <TextField label="Descrição" value={form.description} error={errors.description}
          maxLength={TRANSACTION_DESCRIPTION_MAX_LENGTH} onChangeText={description => change({ description })} />
        <TextField label="Valor (R$)" keyboardType="decimal-pad" value={form.amount} error={errors.amount}
          onChangeText={value => change({ amount: sanitizePositiveAmountInput(value) })} />
        <TextField label="Data" keyboardType="number-pad" value={form.date} error={errors.date}
          onChangeText={value => change({ date: formatDateInputMask(value) })} />
        {form.type === 'EXPENSE' && <TextField label="Forma de pagamento (opcional)" value={form.paymentMethod}
          maxLength={TRANSACTION_PAYMENT_METHOD_MAX_LENGTH} error={errors.paymentMethod} onChangeText={paymentMethod => change({ paymentMethod })} />}
      </View>
      <Text style={s.label}>Categoria</Text>
      {!!form.category && !options.some(c => c.name === form.category && c.origin === form.categoryType) &&
        <Text style={s.muted}>Categoria atual: {form.category}</Text>}
      <View style={s.choices}>{options.map(c => <Chip key={c.id} label={c.name}
        active={form.category === c.name && form.categoryType === c.origin} onPress={() => change({ category: c.name, categoryType: c.origin })} />)}</View>
      {!options.length && <Text style={s.muted}>Nenhuma categoria disponível para esta seleção.</Text>}
      {!!errors.category && <Text style={s.error}>{errors.category}</Text>}
      {accountOptions.length > 0 && <><Text style={s.label}>Conta</Text><View style={s.choices}>
        {accountOptions.map(a => <Chip key={a.id} label={a.name} active={form.bankAccountId === a.id}
          onPress={() => change({ bankAccountId: a.id })} />)}
      </View></>}
      {!!errors.bankAccountId && <Text style={s.error}>{errors.bankAccountId}</Text>}
      {!!failure && <Text accessibilityRole="alert" style={s.error}>{failure}</Text>}
      <PrimaryButton title="Salvar alterações" onPress={save} loading={isMutating} />
    </View>
  </HistoryModal>;
}
