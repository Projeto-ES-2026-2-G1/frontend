import {
  COMPANY_BUSINESS_TYPE_OPTIONS,
  type Company,
  type CompanyBusinessType,
  type CompanyFormErrors,
  type CompanyFormValues,
  type CompanyPayload,
} from '../types';

const MAX_COMPANY_NAME_LENGTH = 120;

/**
 * Converte entradas diversas (enum, rótulo PT-BR ou texto legado) para o enum `BusinessType` do back-end.
 */
export function normalizeCompanyBusinessType(value: unknown): CompanyBusinessType {
  if (typeof value !== 'string') return 'OUTROS';
  const normalized = value
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (normalized === 'COMERCIO') return 'COMERCIO';
  if (normalized === 'SERVICOS' || normalized === 'SERVICO') return 'SERVICOS';
  if (normalized === 'INDUSTRIA') return 'INDUSTRIA';
  return 'OUTROS';
}

/**
 * Retorna o rótulo amigável em português para o enum `BusinessType` do back-end.
 */
export function getCompanyBusinessTypeLabel(
  businessType: CompanyBusinessType | string | null | undefined
): string {
  const normalized = normalizeCompanyBusinessType(businessType);
  return (
    COMPANY_BUSINESS_TYPE_OPTIONS.find((option) => option.value === normalized)?.label ??
    'Outros'
  );
}

/**
 * Extrai apenas os dígitos numéricos de um CNPJ, limitando a 14 caracteres.
 */
export function normalizeCnpjDigits(value: string): string {
  return value.replace(/\D/g, '').slice(0, 14);
}

/**
 * Aplica máscara progressiva de CNPJ (00.000.000/0000-00) durante a digitação.
 */
export function maskCnpjInput(value: string): string {
  const digits = normalizeCnpjDigits(value);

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

/**
 * Valida o formulário de criação/edição de empresa conforme contrato do back-end (`CompanyCreateRequest`):
 * - Nome da empresa: obrigatório (até 120 caracteres)
 * - Nome fantasia: opcional (até 120 caracteres)
 * - Tipo de negócio: enum `COMERCIO | SERVICOS | INDUSTRIA | OUTROS`
 * - CNPJ: opcional; se preenchido, deve conter exatamente 14 dígitos
 */
export function validateCompanyForm(values: CompanyFormValues): CompanyFormErrors {
  const errors: CompanyFormErrors = {};

  const trimmedName = values.name.trim();
  if (!trimmedName) {
    errors.name = 'Informe o nome da empresa.';
  } else if (trimmedName.length > MAX_COMPANY_NAME_LENGTH) {
    errors.name = `O nome da empresa deve ter no máximo ${MAX_COMPANY_NAME_LENGTH} caracteres.`;
  }

  if (values.tradeName.trim().length > MAX_COMPANY_NAME_LENGTH) {
    errors.tradeName = `O nome fantasia deve ter no máximo ${MAX_COMPANY_NAME_LENGTH} caracteres.`;
  }

  const cnpjDigits = normalizeCnpjDigits(values.cnpj);
  if (values.cnpj.trim().length > 0 && cnpjDigits.length !== 14) {
    errors.cnpj = 'O CNPJ deve conter exatamente 14 dígitos.';
  }

  return errors;
}

export function hasCompanyFormErrors(errors: CompanyFormErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/**
 * Converte os valores do formulário no payload normalizado para o serviço/API.
 */
export function toCompanyPayload(values: CompanyFormValues): CompanyPayload {
  const tradeName = values.tradeName.trim();
  const cnpjDigits = normalizeCnpjDigits(values.cnpj);

  return {
    name: values.name.trim(),
    tradeName: tradeName || null,
    businessType: normalizeCompanyBusinessType(values.businessType),
    cnpj: cnpjDigits || null,
    isPrimary: values.isPrimary,
  };
}

/**
 * Inicializa os valores do formulário a partir de uma empresa existente ou em branco.
 */
export function toCompanyFormValues(
  company?: Company | null,
  defaultPrimary = false
): CompanyFormValues {
  if (!company) {
    return {
      name: '',
      tradeName: '',
      businessType: 'OUTROS',
      cnpj: '',
      isPrimary: defaultPrimary,
    };
  }

  return {
    name: company.name,
    tradeName: company.tradeName ?? '',
    businessType: normalizeCompanyBusinessType(company.businessType),
    cnpj: company.cnpj ? maskCnpjInput(company.cnpj) : '',
    isPrimary: company.isPrimary,
  };
}

/**
 * Gera até 2 iniciais para o avatar da empresa no cabeçalho/menu lateral.
 */
export function getCompanyInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return 'ME';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}
