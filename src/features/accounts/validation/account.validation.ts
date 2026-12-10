import type { Company } from '@features/companies/types';
import type {
  AccountContext,
  BankAccount,
  BankAccountFormErrors,
  BankAccountFormValues,
  BankAccountPayload,
} from '../types';

const MAX_NAME_LENGTH = 120;
const MAX_INSTITUTION_LENGTH = 120;

/**
 * Arredonda um número financeiro para 2 casas decimais evitando ruído de ponto flutuante.
 */
export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Filtra a digitação do campo de saldo mantendo dígitos, separadores decimais e sinal negativo.
 */
export function sanitizeBalanceInput(value: string): string {
  const cleaned = value.replace(/[^\d.,-]/g, '');
  const isNegative = cleaned.startsWith('-');
  const withoutSigns = cleaned.replace(/-/g, '');
  return isNegative ? `-${withoutSigns}` : withoutSigns;
}

/**
 * Converte uma entrada textual em número válido (suporta formatos pt-BR e en-US,
 * como "1.500,50", "1500,50", "1500.50", "-250,00" ou "0").
 */
export function parseCurrencyInput(rawValue: string): number | null {
  const trimmed = rawValue.trim().replace(/^R\$\s*/i, '').replace(/\s+/g, '');
  if (!trimmed || trimmed === '-' || trimmed === ',' || trimmed === '.') {
    return null;
  }

  if (!/^-?[\d.,]+$/.test(trimmed)) {
    return null;
  }

  const isNegative = trimmed.startsWith('-');
  const unsigned = isNegative ? trimmed.slice(1) : trimmed;
  if (!/\d/.test(unsigned)) {
    return null;
  }

  const hasComma = unsigned.includes(',');
  const hasDot = unsigned.includes('.');

  let normalized = unsigned;

  if (hasComma && hasDot) {
    const lastComma = unsigned.lastIndexOf(',');
    const lastDot = unsigned.lastIndexOf('.');

    if (lastComma > lastDot) {
      normalized = unsigned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = unsigned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = unsigned.split(',');
    if (parts.length > 2) return null;
    normalized = `${parts[0]}.${parts[1]}`;
  } else if (hasDot) {
    const parts = unsigned.split('.');
    if (parts.length > 2) {
      const validGrouping = parts.every((part, idx) =>
        idx === 0 ? part.length >= 1 && part.length <= 3 : part.length === 3
      );
      if (!validGrouping) return null;
      normalized = parts.join('');
    } else if (
      parts[1].length === 3 &&
      parts[0].length <= 3 &&
      parts[0].length >= 1 &&
      !/^0+$/.test(parts[0])
    ) {
      normalized = `${parts[0]}${parts[1]}`;
    } else {
      normalized = unsigned;
    }
  }

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  return roundCurrency(isNegative ? -parsed : parsed);
}

/**
 * Formata um número para exibição editável no input de saldo inicial (ex.: "1.500,00").
 */
export function formatBalanceForInput(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundCurrency(value));
}

/**
 * Valida o formulário de criação/edição de conta financeira conforme contrato do back-end
 * (`BankAccountCreateRequest`):
 * - Nome da conta: obrigatório (até 120 caracteres)
 * - Saldo inicial: obrigatório, numérico válido
 * - Contexto: obrigatório (Pessoal ou Empresa)
 * - Instituição financeira: opcional na UI (até 120 caracteres; padrão "Carteira padrão" na API)
 */
export function validateAccountForm(
  values: BankAccountFormValues
): BankAccountFormErrors {
  const errors: BankAccountFormErrors = {};
  const trimmedName = values.name.trim();

  if (!trimmedName) {
    errors.name = 'Informe o nome da conta.';
  } else if (trimmedName.length > MAX_NAME_LENGTH) {
    errors.name = `O nome da conta deve ter no máximo ${MAX_NAME_LENGTH} caracteres.`;
  }

  const parsedBalance = parseCurrencyInput(values.initialBalance);
  if (values.initialBalance.trim().length === 0) {
    errors.initialBalance = 'Informe o saldo inicial da conta.';
  } else if (parsedBalance === null) {
    errors.initialBalance = 'Informe um valor numérico válido (ex.: 0,00 ou 1.500,50).';
  }

  if (values.context !== 'PERSONAL' && values.context !== 'COMPANY') {
    errors.context = 'Selecione o contexto da conta (Pessoal ou Empresa).';
  }

  if (values.financialInstitution.trim().length > MAX_INSTITUTION_LENGTH) {
    errors.financialInstitution = `A instituição deve ter no máximo ${MAX_INSTITUTION_LENGTH} caracteres.`;
  }

  return errors;
}

export function hasAccountFormErrors(errors: BankAccountFormErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/**
 * Converte os valores do formulário para o payload normalizado do serviço/API.
 */
export function toAccountPayload(values: BankAccountFormValues): BankAccountPayload {
  const parsedBalance = parseCurrencyInput(values.initialBalance) ?? 0;
  const institution = values.financialInstitution.trim();

  return {
    name: values.name.trim(),
    initialBalance: parsedBalance,
    context: values.context,
    financialInstitution: institution || null,
  };
}

/**
 * Inicializa os valores do formulário a partir de uma conta existente ou de valores padrão.
 */
export function toAccountFormValues(
  account?: BankAccount | null,
  defaultContext: AccountContext = 'COMPANY'
): BankAccountFormValues {
  if (!account) {
    return {
      name: '',
      initialBalance: '0,00',
      context: defaultContext,
      financialInstitution: '',
    };
  }

  return {
    name: account.name,
    initialBalance: formatBalanceForInput(account.initialBalance),
    context: account.context,
    financialInstitution: account.financialInstitution ?? '',
  };
}

/**
 * Resolve o rótulo de contexto exibido na listagem ("Pessoal" ou "Empresa").
 */
export function getAccountContextLabel(
  account: Pick<BankAccount, 'context'>,
  companies: Company[] = []
): string {
  if (account.context === 'PERSONAL') {
    return 'Pessoal';
  }

  const primaryCompany = companies.find((company) => company.isPrimary) ?? companies[0];
  return primaryCompany?.name ?? 'Empresa';
}

/**
 * Indica se a conta possui lançamentos vinculados e portanto não pode ser excluída.
 */
export function accountHasLinkedTransactions(
  account: Pick<BankAccount, 'hasTransactions' | 'transactionsCount'>
): boolean {
  return account.hasTransactions || account.transactionsCount > 0;
}
