import type { BankAccount } from '@features/accounts/types';
import { parseCurrencyInput, roundCurrency } from '@features/accounts/validation';
import type {
  AccountTransfer,
  TransactionContext,
  TransferDirection,
  TransferFormErrors,
  TransferFormValues,
  TransferPayload,
} from '../types';
import {
  formatDatePtBr,
  getTodayIsoDate,
  parseDateInputToIso,
  TRANSACTION_AMOUNT_MAX,
  TRANSACTION_DESCRIPTION_MAX_LENGTH,
} from './transaction.validation';

/**
 * Determina o sentido da transferência quando origem e destino têm contextos opostos.
 */
export function resolveTransferDirection(
  sourceContext: TransactionContext | undefined,
  destinationContext: TransactionContext | undefined
): TransferDirection | null {
  if (!sourceContext || !destinationContext || sourceContext === destinationContext) {
    return null;
  }

  return sourceContext === 'COMPANY'
    ? 'COMPANY_TO_PERSONAL'
    : 'PERSONAL_TO_COMPANY';
}

/**
 * Retorna o rótulo legível do sentido da transferência (`Empresa para Pessoal` ou `Pessoal para Empresa`).
 */
export function getTransferDirectionLabel(direction: TransferDirection): string {
  return direction === 'COMPANY_TO_PERSONAL'
    ? 'Empresa para Pessoal'
    : 'Pessoal para Empresa';
}

/**
 * Retorna a natureza da operação (`Retirada` ou `Aporte / Transferência`).
 */
export function getTransferKindLabel(direction: TransferDirection): string {
  return direction === 'COMPANY_TO_PERSONAL'
    ? 'Retirada'
    : 'Aporte / Transferência';
}

/**
 * Valida o formulário de retiradas e transferências entre contas (`F5.3` / `#54`).
 */
export function validateTransferForm(
  values: TransferFormValues,
  accounts: Pick<BankAccount, 'id' | 'context'>[]
): TransferFormErrors {
  const errors: TransferFormErrors = {};
  const sourceId = values.sourceAccountId.trim();
  const destinationId = values.destinationAccountId.trim();

  const sourceAccount = sourceId
    ? accounts.find((acc) => acc.id === sourceId) ?? null
    : null;
  const destinationAccount = destinationId
    ? accounts.find((acc) => acc.id === destinationId) ?? null
    : null;

  if (!sourceId) {
    errors.sourceAccountId = 'Selecione a conta de origem.';
  } else if (!sourceAccount) {
    errors.sourceAccountId = 'A conta de origem selecionada não foi encontrada.';
  }

  if (!destinationId) {
    errors.destinationAccountId = 'Selecione a conta de destino.';
  } else if (!destinationAccount) {
    errors.destinationAccountId =
      'A conta de destino selecionada não foi encontrada.';
  }

  if (sourceAccount && destinationAccount) {
    if (sourceAccount.id === destinationAccount.id) {
      errors.destinationAccountId =
        'Origem e destino devem ser contas distintas.';
    } else if (sourceAccount.context === destinationAccount.context) {
      errors.direction =
        'Origem e destino devem pertencer a contextos opostos (Empresa ↔ Pessoal).';
    }
  }

  const trimmedAmount = values.amount.trim();
  const parsedAmount = parseCurrencyInput(trimmedAmount);
  if (!trimmedAmount) {
    errors.amount = 'Informe o valor da transferência.';
  } else if (parsedAmount === null || parsedAmount <= 0) {
    errors.amount = 'Informe um valor positivo maior que zero.';
  } else if (parsedAmount > TRANSACTION_AMOUNT_MAX) {
    errors.amount = 'O valor máximo permitido é R$ 99.999.999,99.';
  }

  const trimmedDate = values.date.trim();
  const parsedIsoDate = parseDateInputToIso(trimmedDate);
  if (!trimmedDate) {
    errors.date = 'Informe a data da transferência.';
  } else if (!parsedIsoDate) {
    errors.date = 'Informe uma data válida no formato DD/MM/AAAA.';
  } else if (parsedIsoDate > getTodayIsoDate()) {
    errors.date = 'A data não pode ser futura.';
  }

  const trimmedDescription = values.description.trim();
  if (trimmedDescription.length > TRANSACTION_DESCRIPTION_MAX_LENGTH) {
    errors.description = `A descrição deve ter no máximo ${TRANSACTION_DESCRIPTION_MAX_LENGTH} caracteres.`;
  }

  return errors;
}

export function hasTransferFormErrors(errors: TransferFormErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/**
 * Inicializa os valores controlados do formulário de transferência a partir das contas disponíveis.
 */
export function toTransferFormValues(
  accounts: Pick<BankAccount, 'id' | 'context'>[],
  defaultDirection: TransferDirection = 'COMPANY_TO_PERSONAL'
): TransferFormValues {
  const companyAccount = accounts.find((acc) => acc.context === 'COMPANY') ?? null;
  const personalAccount = accounts.find((acc) => acc.context === 'PERSONAL') ?? null;

  const sourceAccount =
    defaultDirection === 'COMPANY_TO_PERSONAL' ? companyAccount : personalAccount;
  const destinationAccount =
    defaultDirection === 'COMPANY_TO_PERSONAL' ? personalAccount : companyAccount;

  return {
    sourceAccountId: sourceAccount?.id ?? '',
    destinationAccountId: destinationAccount?.id ?? '',
    amount: '',
    date: formatDatePtBr(getTodayIsoDate()),
    description: '',
  };
}

/**
 * Converte valores validados do formulário de transferência no payload normalizado do serviço.
 */
export function toTransferPayload(
  values: TransferFormValues,
  accounts: Pick<BankAccount, 'id' | 'context'>[]
): TransferPayload {
  const sourceAccount = accounts.find((acc) => acc.id === values.sourceAccountId);
  const destinationAccount = accounts.find(
    (acc) => acc.id === values.destinationAccountId
  );

  if (!sourceAccount || !destinationAccount) {
    throw new Error('Selecione contas válidas de origem e destino.');
  }

  const direction = resolveTransferDirection(
    sourceAccount.context,
    destinationAccount.context
  );

  if (!direction) {
    throw new Error(
      'Origem e destino devem pertencer a contextos opostos (Empresa ↔ Pessoal).'
    );
  }

  const parsedAmount = parseCurrencyInput(values.amount) ?? 0;
  const isoDate = parseDateInputToIso(values.date) ?? getTodayIsoDate();
  const description = values.description.trim() || null;

  return {
    sourceAccountId: sourceAccount.id,
    destinationAccountId: destinationAccount.id,
    sourceContext: sourceAccount.context,
    destinationContext: destinationAccount.context,
    direction,
    amount: roundCurrency(parsedAmount),
    date: isoDate,
    description,
  };
}

/**
 * Ordena transferências da mais recente para a mais antiga.
 */
export function sortTransfersRecentFirst(
  transfers: AccountTransfer[]
): AccountTransfer[] {
  return [...transfers].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    const aStamp = a.updatedAt ?? a.createdAt ?? '';
    const bStamp = b.updatedAt ?? b.createdAt ?? '';
    return bStamp.localeCompare(aStamp);
  });
}
