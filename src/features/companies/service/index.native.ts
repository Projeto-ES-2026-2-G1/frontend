import { apiClient } from '@shared/api';
import type { Company, CompanyPayload } from '../types';
import * as local from './company.service';

export { getCompanyErrorMessage, readStoredActiveCompanyId, writeStoredActiveCompanyId } from './company.service';

type CompanyResponse = {
  id: string;
  name: string;
  fantasyName: string | null;
  businessType: string;
  cnpj: string | null;
  primaryCompany: boolean;
};

function fromResponse(row: CompanyResponse): Company {
  return {
    id: row.id, name: row.name, tradeName: row.fantasyName,
    businessType: row.businessType, cnpj: row.cnpj, isPrimary: row.primaryCompany, email: null,
  };
}

function toRequest(company: CompanyPayload) {
  return {
    name: company.name, fantasyName: company.tradeName, businessType: company.businessType,
    cnpj: company.cnpj, primaryCompany: company.isPrimary,
  };
}

async function companiesUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (!configured) return null;
  const api = configured.endsWith('/api') ? configured : configured + '/api';
  const { data } = await apiClient.get<{ id: string }>(api + '/auth/me');
  if (!data?.id) throw new Error('Não foi possível identificar o usuário autenticado.');
  return api + '/users/' + encodeURIComponent(data.id) + '/companies';
}

async function readCompanies(url: string) {
  const { data } = await apiClient.get<CompanyResponse[]>(url);
  if (!Array.isArray(data)) throw new Error('Resposta inválida ao listar empresas.');
  return data.map(fromResponse);
}

export async function listCompanies(): Promise<Company[]> {
  const url = await companiesUrl();
  return url ? readCompanies(url) : local.listCompanies();
}

export async function createCompany(payload: CompanyPayload): Promise<Company> {
  const url = await companiesUrl();
  if (!url) return local.createCompany(payload);
  const { data } = await apiClient.post<CompanyResponse>(url, toRequest(payload));
  return fromResponse(data);
}

export async function updateCompany(id: string, payload: CompanyPayload): Promise<Company> {
  const url = await companiesUrl();
  if (!url) return local.updateCompany(id, payload);
  const { data } = await apiClient.put<CompanyResponse>(url + '/' + encodeURIComponent(id), toRequest(payload));
  return fromResponse(data);
}

export async function setPrimaryCompany(id: string): Promise<Company[]> {
  const url = await companiesUrl();
  if (!url) return local.setPrimaryCompany(id);
  const companies = await readCompanies(url);
  const company = companies.find(item => item.id === id);
  if (!company) throw new Error('Empresa não encontrada.');
  await apiClient.put(url + '/' + encodeURIComponent(id), toRequest({ ...company, isPrimary: true }));
  return readCompanies(url);
}
