import type {
  BusinessType,
  LoginFormErrors,
  LoginFormValues,
  RegisterWithCompanyPayload,
  SignupFormErrors,
  SignupFormValues,
} from '../types';
import { MIN_PASSWORD_LENGTH } from './password-recovery.validation';

export const MAX_PASSWORD_LENGTH = 72;
export const MAX_NAME_LENGTH = 120;
export const MAX_EMAIL_LENGTH = 160;
export const MAX_PHONE_LENGTH = 20;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_BUSINESS_TYPES: ReadonlySet<string> = new Set<BusinessType>([
  'COMERCIO',
  'SERVICOS',
  'INDUSTRIA',
  'OUTROS',
]);

/** Remove qualquer caractere não numérico. */
export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/** Verifica formato básico de e-mail. */
export function isValidEmail(value: string): boolean {
  const normalized = value.trim();
  return normalized.length <= MAX_EMAIL_LENGTH && EMAIL_REGEX.test(normalized);
}

/** Valida dígitos verificadores de CPF (11 dígitos). */
export function isValidCpf(raw: string): boolean {
  const cpf = onlyDigits(raw);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) {
    return false;
  }

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(cpf[i]) * (10 - i);
  }
  let check = 11 - (sum % 11);
  if (check >= 10) check = 0;
  if (check !== Number(cpf[9])) {
    return false;
  }

  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += Number(cpf[i]) * (11 - i);
  }
  check = 11 - (sum % 11);
  if (check >= 10) check = 0;
  return check === Number(cpf[10]);
}

/** Valida dígitos verificadores de CNPJ (14 dígitos). */
export function isValidCnpj(raw: string): boolean {
  const cnpj = onlyDigits(raw);
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) {
    return false;
  }

  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(cnpj[i]) * weights1[i];
  }
  let remainder = sum % 11;
  const digit1 = remainder < 2 ? 0 : 11 - remainder;
  if (digit1 !== Number(cnpj[12])) {
    return false;
  }

  sum = 0;
  for (let i = 0; i < 13; i++) {
    sum += Number(cnpj[i]) * weights2[i];
  }
  remainder = sum % 11;
  const digit2 = remainder < 2 ? 0 : 11 - remainder;
  return digit2 === Number(cnpj[13]);
}

/** Valida se o documento informado é um CPF (11 dígitos) ou CNPJ (14 dígitos) válido. */
export function isValidCpfOrCnpj(raw: string): boolean {
  const digits = onlyDigits(raw);
  if (digits.length === 11) return isValidCpf(digits);
  if (digits.length === 14) return isValidCnpj(digits);
  return false;
}

/** Valida telefone brasileiro com DDD (10 ou 11 dígitos). */
export function isValidPhone(raw: string): boolean {
  const digits = onlyDigits(raw);
  return digits.length === 10 || digits.length === 11;
}

/** Aplica máscara progressiva de CPF (até 11 dígitos) ou CNPJ (12 a 14 dígitos). */
export function maskCpfOrCnpjInput(value: string): string {
  const digits = onlyDigits(value).slice(0, 14);

  if (digits.length <= 11) {
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
    if (digits.length <= 9) {
      return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    }
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
  }

  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }

  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

/** Aplica máscara progressiva de CNPJ (00.000.000/0000-00). */
export function maskCompanyCnpjInput(value: string): string {
  const digits = onlyDigits(value).slice(0, 14);

  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  }
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

/** Aplica máscara progressiva de telefone brasileiro com DDD. */
export function maskPhoneInput(value: string): string {
  const digits = onlyDigits(value).slice(0, 11);

  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/**
 * Normaliza o identificador de login conforme o contrato do back-end:
 * - E-mail: trim + lowercase
 * - CPF/CNPJ: apenas dígitos (11 ou 14)
 */
export function normalizeLoginIdentifier(raw: string): string {
  const trimmed = raw.trim();
  if (/[a-zA-Z@]/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return onlyDigits(trimmed);
}

/**
 * Valida o formulário de login (Página 1 do protótipo):
 * - Identificador: e-mail, CPF ou CNPJ válidos
 * - Senha: obrigatória, mínimo de 8 caracteres
 */
export function validateLoginForm(values: LoginFormValues): LoginFormErrors {
  const errors: LoginFormErrors = {};
  const trimmedIdentifier = values.identifier.trim();

  if (!trimmedIdentifier) {
    errors.identifier = 'Informe seu CPF, CNPJ ou e-mail.';
  } else if (/[a-zA-Z@]/.test(trimmedIdentifier)) {
    if (!isValidEmail(trimmedIdentifier)) {
      errors.identifier = 'Informe um e-mail válido.';
    }
  } else if (!isValidCpfOrCnpj(trimmedIdentifier)) {
    errors.identifier = 'Informe um CPF, CNPJ ou e-mail válido.';
  }

  if (!values.password || !values.password.trim()) {
    errors.password = 'Informe sua senha.';
  } else if (values.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `A senha deve ter no mínimo ${MIN_PASSWORD_LENGTH} caracteres.`;
  } else if (values.password.length > MAX_PASSWORD_LENGTH) {
    errors.password = `A senha deve ter no máximo ${MAX_PASSWORD_LENGTH} caracteres.`;
  }

  return errors;
}

/**
 * Valida o formulário de cadastro inicial com primeira empresa (Página 2 do protótipo),
 * alinhado aos DTOs `UserRegistrationRequest` e `CompanyCreateRequest` do back-end.
 */
export function validateSignupForm(values: SignupFormValues): SignupFormErrors {
  const errors: SignupFormErrors = {};

  const trimmedName = values.name.trim();
  if (!trimmedName) {
    errors.name = 'Informe seu nome.';
  } else if (trimmedName.length > MAX_NAME_LENGTH) {
    errors.name = `O nome deve ter no máximo ${MAX_NAME_LENGTH} caracteres.`;
  }

  const documentDigits = onlyDigits(values.document);
  if (!documentDigits) {
    errors.document = 'Informe seu CPF ou CNPJ.';
  } else if (!isValidCpfOrCnpj(documentDigits)) {
    errors.document = 'Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido.';
  }

  const trimmedEmail = values.email.trim();
  if (!trimmedEmail) {
    errors.email = 'Informe seu e-mail.';
  } else if (!isValidEmail(trimmedEmail)) {
    errors.email = 'Informe um e-mail válido.';
  }

  const trimmedPhone = values.phone.trim();
  if (trimmedPhone.length > 0) {
    if (!isValidPhone(trimmedPhone) || trimmedPhone.length > MAX_PHONE_LENGTH) {
      errors.phone = 'Informe um telefone válido com DDD.';
    }
  }

  if (!values.password || !values.password.trim()) {
    errors.password = 'Crie uma senha.';
  } else if (values.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `A senha deve ter no mínimo ${MIN_PASSWORD_LENGTH} caracteres.`;
  } else if (values.password.length > MAX_PASSWORD_LENGTH) {
    errors.password = `A senha deve ter no máximo ${MAX_PASSWORD_LENGTH} caracteres.`;
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Confirme sua senha.';
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'As senhas não coincidem.';
  }

  const trimmedCompanyName = values.companyName.trim();
  if (!trimmedCompanyName) {
    errors.companyName = 'Informe o nome da sua primeira empresa.';
  } else if (trimmedCompanyName.length > MAX_NAME_LENGTH) {
    errors.companyName = `O nome da empresa deve ter no máximo ${MAX_NAME_LENGTH} caracteres.`;
  }

  const trimmedFantasyName = values.fantasyName.trim();
  if (trimmedFantasyName.length > MAX_NAME_LENGTH) {
    errors.fantasyName = `O nome fantasia deve ter no máximo ${MAX_NAME_LENGTH} caracteres.`;
  }

  if (values.businessType && !VALID_BUSINESS_TYPES.has(values.businessType)) {
    errors.businessType = 'Selecione um tipo de negócio válido.';
  }

  const trimmedCompanyCnpj = values.companyCnpj.trim();
  if (trimmedCompanyCnpj.length > 0 && !isValidCnpj(trimmedCompanyCnpj)) {
    errors.companyCnpj = 'Informe um CNPJ válido com 14 dígitos.';
  }

  return errors;
}

/** Verifica se um objeto de erros de formulário contém alguma mensagem ativa. */
export function hasAuthValidationErrors(
  errors: LoginFormErrors | SignupFormErrors
): boolean {
  return Object.values(errors).some(Boolean);
}

/** Converte os valores validados do formulário de cadastro nos payloads da API. */
export function toRegisterWithCompanyPayload(
  values: SignupFormValues
): RegisterWithCompanyPayload {
  const phoneDigits = onlyDigits(values.phone);
  const fantasyName = values.fantasyName.trim();
  const companyCnpjDigits = onlyDigits(values.companyCnpj);
  const businessType: BusinessType =
    values.businessType && VALID_BUSINESS_TYPES.has(values.businessType)
      ? values.businessType
      : 'OUTROS';

  return {
    user: {
      name: values.name.trim(),
      document: onlyDigits(values.document),
      email: values.email.trim().toLowerCase(),
      phone: phoneDigits || null,
      password: values.password,
    },
    company: {
      name: values.companyName.trim(),
      fantasyName: fantasyName || null,
      businessType,
      cnpj: companyCnpjDigits || null,
      primaryCompany: true,
    },
  };
}
