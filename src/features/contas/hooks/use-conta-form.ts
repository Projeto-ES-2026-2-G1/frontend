import { useMemo, useState } from 'react';
import { validateConta, type ContaForm } from '../forms';
import type { TipoConta } from '../types/contas';

type TextKey = 'nome' | 'saldo' | 'instituicao';

export function useContaForm(initial: ContaForm) {
  const [initialValues] = useState(initial);
  const [values, setValues] = useState<ContaForm>(initial);
  const [touched, setTouched] = useState<Partial<Record<keyof ContaForm, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);

  const errors = useMemo(() => validateConta(values), [values]);
  const isValid = Object.keys(errors).length === 0;
  const isDirty = (Object.keys(values) as (keyof ContaForm)[]).some(
    (key) => values[key] !== initialValues[key],
  );

  const showError = (key: keyof ContaForm) =>
    submitted || touched[key] ? errors[key] : undefined;

  const bind = (key: TextKey, mask?: (value: string) => string) => ({
    value: values[key],
    onChangeText: (v: string) =>
      setValues((prev) => ({ ...prev, [key]: mask ? mask(v) : v })),
    onBlur: () => setTouched((prev) => ({ ...prev, [key]: true })),
    error: showError(key),
  });

  const selectTipo = (tipo: TipoConta) =>
    setValues((prev) => ({
      ...prev,
      tipo,
      empresaId: tipo === 'Empresarial' ? prev.empresaId : null,
    }));

  const selectEmpresa = (empresaId: string) =>
    setValues((prev) => ({ ...prev, empresaId }));

  const setImage = (imageUri: string | null) =>
    setValues((prev) => ({ ...prev, imageUri }));

  const markSubmitted = () => setSubmitted(true);

  return {
    values,
    isValid,
    isDirty,
    showError,
    bind,
    selectTipo,
    selectEmpresa,
    setImage,
    markSubmitted,
  };
}

export type UseContaForm = ReturnType<typeof useContaForm>;