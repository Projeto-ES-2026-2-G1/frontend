import {
  formatBalanceForInput,
  parseCurrencyInput,
  roundCurrency,
} from '@features/accounts/validation';
import type {
  FinancialTransaction,
  PaymentMethodOption,
  TransactionContext,
  TransactionFilterCriteria,
  TransactionFormErrors,
  TransactionFormValues,
  TransactionPayload,
  TransactionSummary,
  TransactionType,
} from '../types';

export const TRANSACTION_DESCRIPTION_MAX_LENGTH = 100;
export const TRANSACTION_CATEGORY_MAX_LENGTH = 50;
export const TRANSACTION_PAYMENT_METHOD_MAX_LENGTH = 20;
export const TRANSACTION_AMOUNT_MAX = 99999999.99;

export const PAYMENT_METHOD_OPTIONS: readonly PaymentMethodOption[] = [
  'PIX',
  'Débito',
  'Crédito',
  'Dinheiro',
  'Boleto',
  'Transferência',
] as const;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Formata componentes numéricos de data como ISO local (`AAAA-MM-DD`).
 */
export function formatIsoDateFromParts(
  year: number,
  month: number,
  day: number
): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Converte um `Date` para ISO local (`AAAA-MM-DD`) sem deslocamento UTC.
 */
export function formatLocalIsoDate(date: Date): string {
  return formatIsoDateFromParts(
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate()
  );
}

/**
 * Retorna a data de hoje em `AAAA-MM-DD` no fuso local.
 */
export function getTodayIsoDate(referenceDate = new Date()): string {
  return formatLocalIsoDate(referenceDate);
}

/**
 * Retorna o intervalo completo do mês atual (`AAAA-MM-01` até o último dia do mês).
 */
export function getCurrentMonthRange(referenceDate = new Date()): {
  startDate: string;
  endDate: string;
} {
  const year = referenceDate.getFullYear();
  const monthIndex = referenceDate.getMonth();
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  return {
    startDate: formatIsoDateFromParts(year, monthIndex + 1, 1),
    endDate: formatIsoDateFromParts(year, monthIndex + 1, lastDay),
  };
}

/**
 * Retorna o intervalo completo do mês anterior em ISO local.
 */
export function getPreviousMonthRange(referenceDate = new Date()): {
  startDate: string;
  endDate: string;
} {
  const firstOfPrev = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth() - 1,
    1
  );
  const lastOfPrev = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    0
  );
  return {
    startDate: formatLocalIsoDate(firstOfPrev),
    endDate: formatLocalIsoDate(lastOfPrev),
  };
}

/**
 * Retorna os últimos `days` dias terminando hoje (inclusive), em ISO local.
 */
export function getLastDaysRange(
  days: number,
  referenceDate = new Date()
): { startDate: string; endDate: string } {
  const safeDays = Math.max(1, Math.trunc(days));
  const end = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const start = new Date(
    end.getFullYear(),
    end.getMonth(),
    end.getDate() - (safeDays - 1)
  );
  return {
    startDate: formatLocalIsoDate(start),
    endDate: formatLocalIsoDate(end),
  };
}

/**
 * Verifica se uma string está em formato `AAAA-MM-DD` e representa uma data civil válida.
 */
export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const parsed = new Date(year, month - 1, day);
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

/**
 * Formata data ISO (`AAAA-MM-DD`) para exibição pt-BR (`DD/MM/AAAA`).
 */
export function formatDatePtBr(isoDate: string): string {
  const trimmed = isoDate.trim();
  if (!isValidIsoDate(trimmed)) {
    return trimmed;
  }
  const [year, month, day] = trimmed.split('-');
  return `${day}/${month}/${year}`;
}

/**
 * Converte entradas `DD/MM/AAAA` ou `AAAA-MM-DD` para ISO local (`AAAA-MM-DD`).
 */
export function parseDateInputToIso(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return isValidIsoDate(trimmed) ? trimmed : null;
  }

  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!brMatch) {
    return null;
  }

  const iso = `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  return isValidIsoDate(iso) ? iso : null;
}

/**
 * Aplica máscara progressiva `DD/MM/AAAA` durante a digitação de data.
 */
export function formatDateInputMask(input: string): string {
  const trimmed = input.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed) && isValidIsoDate(trimmed)) {
    return formatDatePtBr(trimmed);
  }

  const digits = input.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/**
 * Filtra a digitação de valor positivo permitindo dígitos e separadores decimais.
 */
export function sanitizePositiveAmountInput(value: string): string {
  return value.replace(/[^\d.,]/g, '');
}

/**
 * Valida o período (`startDate` e `endDate`) aceitando strings vazias, `DD/MM/AAAA` ou `AAAA-MM-DD`.
 */
export function validateDateRange(
  startDateInput: string,
  endDateInput: string
): { startDate: string | null; endDate: string | null; error: string | null } {
  const trimmedStart = startDateInput.trim();
  const trimmedEnd = endDateInput.trim();

  let parsedStart: string | null = null;
  let parsedEnd: string | null = null;

  if (trimmedStart.length > 0) {
    parsedStart = parseDateInputToIso(trimmedStart);
    if (!parsedStart) {
      return {
        startDate: null,
        endDate: null,
        error: 'Informe a data inicial no formato DD/MM/AAAA.',
      };
    }
  }

  if (trimmedEnd.length > 0) {
    parsedEnd = parseDateInputToIso(trimmedEnd);
    if (!parsedEnd) {
      return {
        startDate: parsedStart,
        endDate: null,
        error: 'Informe a data final no formato DD/MM/AAAA.',
      };
    }
  }

  if (parsedStart && parsedEnd && parsedStart > parsedEnd) {
    return {
      startDate: parsedStart,
      endDate: parsedEnd,
      error: 'A data inicial deve ser anterior ou igual à data final.',
    };
  }

  return {
    startDate: parsedStart,
    endDate: parsedEnd,
    error: null,
  };
}

/**
 * Valida o formulário de criação/edição de receita ou despesa conforme contrato do back-end (`#50`).
 */
export function validateTransactionForm(
  values: TransactionFormValues,
  options?: { requireBankAccount?: boolean }
): TransactionFormErrors {
  const errors: TransactionFormErrors = {};

  if (values.type !== 'INCOME' && values.type !== 'EXPENSE') {
    errors.type = 'Selecione o tipo do lançamento (Receita ou Despesa).';
  }

  if (values.context !== 'PERSONAL' && values.context !== 'COMPANY') {
    errors.context = 'Selecione o contexto (Empresa ou Pessoal).';
  }

  const trimmedCategory = values.category.trim();
  if (!trimmedCategory) {
    errors.category = 'Selecione uma categoria.';
  } else if (trimmedCategory.length > TRANSACTION_CATEGORY_MAX_LENGTH) {
    errors.category = `A categoria deve ter no máximo ${TRANSACTION_CATEGORY_MAX_LENGTH} caracteres.`;
  }

  const trimmedAmount = values.amount.trim();
  const parsedAmount = parseCurrencyInput(trimmedAmount);
  if (!trimmedAmount) {
    errors.amount = 'Informe o valor do lançamento.';
  } else if (parsedAmount === null || parsedAmount <= 0) {
    errors.amount = 'Informe um valor positivo maior que zero.';
  } else if (parsedAmount > TRANSACTION_AMOUNT_MAX) {
    errors.amount = 'O valor máximo permitido é R$ 99.999.999,99.';
  }

  const trimmedDate = values.date.trim();
  const parsedIsoDate = parseDateInputToIso(trimmedDate);
  if (!trimmedDate) {
    errors.date = 'Informe a data do lançamento.';
  } else if (!parsedIsoDate) {
    errors.date = 'Informe uma data válida no formato DD/MM/AAAA.';
  } else if (parsedIsoDate > getTodayIsoDate()) {
    errors.date = 'A data não pode ser futura.';
  }

  const trimmedDescription = values.description.trim();
  if (!trimmedDescription) {
    errors.description = 'Informe uma descrição para o lançamento.';
  } else if (trimmedDescription.length > TRANSACTION_DESCRIPTION_MAX_LENGTH) {
    errors.description = `A descrição deve ter no máximo ${TRANSACTION_DESCRIPTION_MAX_LENGTH} caracteres.`;
  }

  if (values.type === 'EXPENSE') {
    const trimmedPaymentMethod = values.paymentMethod.trim();
    if (trimmedPaymentMethod.length > TRANSACTION_PAYMENT_METHOD_MAX_LENGTH) {
      errors.paymentMethod = `A forma de pagamento deve ter no máximo ${TRANSACTION_PAYMENT_METHOD_MAX_LENGTH} caracteres.`;
    }
  }

  if (options?.requireBankAccount && !values.bankAccountId.trim()) {
    errors.bankAccountId = 'Selecione a conta financeira vinculada.';
  }

  return errors;
}

export function hasTransactionFormErrors(
  errors: TransactionFormErrors
): boolean {
  return Object.values(errors).some(Boolean);
}

/**
 * Inicializa valores controlados do formulário a partir de um lançamento ou de padrões.
 */
export function toTransactionFormValues(
  transaction?: FinancialTransaction | null,
  defaults?: {
    type?: TransactionType;
    context?: TransactionContext;
    bankAccountId?: string | null;
    category?: string;
  }
): TransactionFormValues {
  if (!transaction) {
    return {
      type: defaults?.type ?? 'EXPENSE',
      context: defaults?.context ?? 'COMPANY',
      category: defaults?.category ?? '',
      categoryType: 'STANDARD',
      amount: '',
      date: formatDatePtBr(getTodayIsoDate()),
      description: '',
      paymentMethod: '',
      bankAccountId: defaults?.bankAccountId ?? '',
    };
  }

  return {
    type: transaction.type,
    context: transaction.context,
    category: transaction.category,
    categoryType: transaction.categoryType,
    amount: formatBalanceForInput(transaction.amount),
    date: formatDatePtBr(transaction.date),
    description: transaction.description,
    paymentMethod:
      transaction.type === 'EXPENSE' ? transaction.paymentMethod ?? '' : '',
    bankAccountId: transaction.bankAccountId,
  };
}

/**
 * Converte valores validados do formulário no payload enviado ao serviço/API.
 */
export function toTransactionPayload(
  values: TransactionFormValues
): TransactionPayload {
  const parsedAmount = parseCurrencyInput(values.amount) ?? 0;
  const isoDate = parseDateInputToIso(values.date) ?? getTodayIsoDate();
  const paymentMethod =
    values.type === 'EXPENSE' ? values.paymentMethod.trim() || null : null;

  return {
    type: values.type,
    amount: roundCurrency(parsedAmount),
    date: isoDate,
    description: values.description.trim(),
    category: values.category.trim(),
    categoryType: values.categoryType,
    context: values.context,
    bankAccountId: values.bankAccountId.trim() || null,
    paymentMethod,
  };
}

/**
 * Filtra lançamentos combinando busca textual, período, contexto, tipo, categoria, conta e empresa.
 */
export function filterTransactions(
  transactions: FinancialTransaction[],
  criteria: TransactionFilterCriteria,
  options?: {
    accountCompanyMap?: Map<string, string | null>;
    accountNameMap?: Map<string, string>;
    selectedCategoryName?: string | null;
  }
): FinancialTransaction[] {
  const normalizedQuery = criteria.searchQuery?.trim().toLowerCase() ?? '';
  const targetCategoryName = (
    options?.selectedCategoryName ??
    (criteria.category && criteria.category !== 'ALL' ? criteria.category : '')
  )
    .trim()
    .toLowerCase();

  return transactions.filter((item) => {
    if (criteria.context && criteria.context !== 'ALL' && item.context !== criteria.context) {
      return false;
    }

    if (criteria.type && criteria.type !== 'ALL' && item.type !== criteria.type) {
      return false;
    }

    if (criteria.startDate && item.date < criteria.startDate) {
      return false;
    }

    if (criteria.endDate && item.date > criteria.endDate) {
      return false;
    }

    if (targetCategoryName) {
      if (item.category.trim().toLowerCase() !== targetCategoryName) {
        return false;
      }
    }

    if (criteria.bankAccountId && item.bankAccountId !== criteria.bankAccountId) {
      return false;
    }

    if (criteria.companyId) {
      if (item.context !== 'COMPANY') {
        return false;
      }
      const mappedCompany = options?.accountCompanyMap?.get(item.bankAccountId);
      if (mappedCompany !== undefined && mappedCompany !== null && mappedCompany !== criteria.companyId) {
        return false;
      }
    }

    if (normalizedQuery) {
      const accountName = options?.accountNameMap?.get(item.bankAccountId) ?? '';
      const searchable = [
        item.description,
        item.category,
        item.paymentMethod ?? '',
        accountName,
      ]
        .join(' ')
        .toLowerCase();

      if (!searchable.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Calcula totais de receitas, despesas e saldo para uma lista filtrada de transações.
 */
export function summarizeTransactions(
  transactions: FinancialTransaction[]
): TransactionSummary {
  let incomeTotal = 0;
  let expenseTotal = 0;

  for (const item of transactions) {
    if (item.type === 'INCOME') {
      incomeTotal += item.amount;
    } else {
      expenseTotal += item.amount;
    }
  }

  const roundedIncome = roundCurrency(incomeTotal);
  const roundedExpense = roundCurrency(expenseTotal);

  return {
    incomeTotal: roundedIncome,
    expenseTotal: roundedExpense,
    balance: roundCurrency(roundedIncome - roundedExpense),
    count: transactions.length,
  };
}

export function getTransactionTypeLabel(type: TransactionType): string {
  return type === 'INCOME' ? 'Receita' : 'Despesa';
}

export function getTransactionContextLabel(context: TransactionContext): string {
  return context === 'COMPANY' ? 'Empresa' : 'Pessoal';
}
