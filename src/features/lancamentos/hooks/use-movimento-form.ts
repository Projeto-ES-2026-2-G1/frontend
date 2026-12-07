import { useMemo, useState } from 'react';
import {
  createInitialForm,
  validateMovimento,
  type MovimentoForm,
} from '../form';
import type { TipoMovimento } from '../types/lancamentos';

type TextKey = 'valor' | 'data' | 'descricao';

export function useMovimentoForm(tipo: TipoMovimento) {
  const [values, setValues] = useState<MovimentoForm>(createInitialForm);
  const [touched, setTouched] = useState<Partial<Record<keyof MovimentoForm, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);

  const errors = useMemo(() => validateMovimento(tipo, values), [tipo, values]);
  const isValid = Object.keys(errors).length === 0;

  const showError = (key: keyof MovimentoForm) =>
    submitted || touched[key] ? errors[key] : undefined;

  const bind = (key: TextKey, mask?: (value: string) => string) => ({
    value: values[key],
    onChangeText: (v: string) =>
      setValues((prev) => ({ ...prev, [key]: mask ? mask(v) : v })),
    onBlur: () => setTouched((prev) => ({ ...prev, [key]: true })),
    error: showError(key),
  });

  const setField = <K extends keyof MovimentoForm>(
    key: K,
    value: MovimentoForm[K],
  ) => setValues((prev) => ({ ...prev, [key]: value }));

  const markSubmitted = () => setSubmitted(true);

  return { values, isValid, showError, bind, setField, markSubmitted };
}