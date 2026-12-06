import { useState } from 'react';
import { Text, View } from 'react-native';
import { PrimaryButton, TextField } from '@shared/components';
import type { Category } from '@features/categories/types';
import { formatDateInputMask, formatDatePtBr, getTransactionContextLabel, getTransactionTypeLabel, validateDateRange } from '../../validation';
import { Chip, HistoryModal, s } from './history-controls';
import type { HistoryFilters } from './history-model';

export function HistoryFilterModal({ value, options, onApply, onClose }: {
  value: HistoryFilters; options: Category[]; onApply: (updated: HistoryFilters) => void; onClose: () => void;
}) {
  const [start, setStart] = useState(formatDatePtBr(value.startDate ?? ''));
  const [end, setEnd] = useState(formatDatePtBr(value.endDate ?? ''));
  const [categoryId, setCategoryId] = useState(value.categoryId);
  const [error, setError] = useState('');
  function apply() {
    const range = validateDateRange(start, end);
    if (range.error) { setError(range.error); return; }
    onApply({ ...value, startDate: range.startDate, endDate: range.endDate, categoryId });
  }
  return <HistoryModal title="Filtrar extrato" onClose={onClose}>
    <View style={s.card}>
      <TextField label="Data inicial" placeholder="DD/MM/AAAA" keyboardType="number-pad" value={start}
        onChangeText={text => { setStart(formatDateInputMask(text)); setError(''); }} />
      <TextField label="Data final" placeholder="DD/MM/AAAA" keyboardType="number-pad" value={end}
        onChangeText={text => { setEnd(formatDateInputMask(text)); setError(''); }} error={error} />
    </View>
    <Text style={s.label}>Categoria</Text>
    <View style={s.choices}>
      <Chip label="Todas" active={!categoryId} onPress={() => setCategoryId(null)} />
      {options.map(c => <Chip key={c.id}
        label={[c.name, value.context === 'ALL' && getTransactionContextLabel(c.context),
          value.type === 'ALL' && getTransactionTypeLabel(c.transactionType)].filter(Boolean).join(' · ')}
        active={categoryId === c.id} onPress={() => setCategoryId(c.id)} />)}
    </View>
    <PrimaryButton title="Aplicar filtros" onPress={apply} />
  </HistoryModal>;
}
