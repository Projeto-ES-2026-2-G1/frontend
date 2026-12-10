export type CompanyBusinessType = 'COMERCIO' | 'SERVICOS' | 'INDUSTRIA' | 'OUTROS';

export interface CompanyBusinessTypeOption {
  value: CompanyBusinessType;
  label: string;
}

export const COMPANY_BUSINESS_TYPE_OPTIONS: readonly CompanyBusinessTypeOption[] = [
  { value: 'COMERCIO', label: 'Comércio' },
  { value: 'SERVICOS', label: 'Serviços' },
  { value: 'INDUSTRIA', label: 'Indústria' },
  { value: 'OUTROS', label: 'Outros' },
] as const;

export interface Company {
  id: string;
  name: string;
  tradeName: string | null;
  businessType: CompanyBusinessType;
  cnpj: string | null;
  isPrimary: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CompanyPayload {
  name: string;
  tradeName?: string | null;
  businessType: CompanyBusinessType;
  cnpj?: string | null;
  isPrimary: boolean;
}

export interface CompanyFormValues {
  name: string;
  tradeName: string;
  businessType: CompanyBusinessType;
  cnpj: string;
  isPrimary: boolean;
}

export interface CompanyFormErrors {
  name?: string;
  tradeName?: string;
  cnpj?: string;
}
