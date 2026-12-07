import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton, SegmentedControl, TextField } from '@shared/components';
import { useCategories } from '../../context';
import { getCategoryErrorMessage } from '../../service';
import type { Category, CategoryContext, CategoryPayload } from '../../types';
import { CATEGORY_NAME_MAX_LENGTH, toCategoryPayload, validateCategoryForm } from '../../validation';
import { Action, contexts, types, s } from './category-ui';

export function CategoryEditor({ item, context, onClose, onSaved }: {
  item: Category | null; context: CategoryContext; onClose: () => void;
  onSaved: (context: CategoryContext) => void;
}) {
  const { categories, createCategory, updateCategory, isMutating } = useCategories();
  const [form, setForm] = useState<CategoryPayload>(() => ({
    name: item?.name ?? '', context: item?.context ?? context, transactionType: item?.transactionType ?? 'EXPENSE',
  }));
  const [submitted, setSubmitted] = useState(false);
  const [failure, setFailure] = useState('');
  const errors = validateCategoryForm(form, { existingCategories: categories, editingCategoryId: item?.id });
  async function save() {
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    setFailure('');
    try {
      const payload = toCategoryPayload(form);
      if (item) await updateCategory(item.id, payload);
      else await createCategory(payload);
      onSaved(payload.context);
    } catch (cause) {
      setFailure(getCategoryErrorMessage(cause));
    }
  }
  return <Modal visible animationType="slide" onRequestClose={() => { if (!isMutating) onClose(); }}>
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
          <Action label="Cancelar" onPress={onClose} disabled={isMutating} />
          <Text accessibilityRole="header" style={s.title}>{item ? 'Editar categoria' : 'Nova categoria'}</Text>
          <TextField label="Nome da categoria" value={form.name} maxLength={CATEGORY_NAME_MAX_LENGTH}
            onChangeText={name => setForm(previous => ({ ...previous, name }))} error={submitted ? errors.name : undefined} />
          <Text style={s.label}>Tipo de lançamento</Text>
          <SegmentedControl options={types} value={form.transactionType}
            onChange={transactionType => setForm(previous => ({ ...previous, transactionType }))} />
          <Text style={s.label}>Contexto</Text>
          <SegmentedControl options={contexts} value={form.context}
            onChange={context => setForm(previous => ({ ...previous, context }))} />
          {!!failure && <Text accessibilityRole="alert" style={s.error}>{failure}</Text>}
          <PrimaryButton title="Salvar categoria" loading={isMutating} onPress={save} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </Modal>;
}
