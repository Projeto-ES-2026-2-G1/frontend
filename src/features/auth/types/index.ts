/** Handle comum dos cards da tela de acesso: foca o primeiro campo. */
export interface AuthCardHandle {
  focusFirstField(): void;
}

/** Card atualmente visível na tela de acesso web. */
export type AuthCardActive = 'login' | 'cadastro' | 'recuperar' | 'redefinir';

export interface PasswordRecoveryRequest {
  email: string;
}

export interface PasswordResetRequest {
  token: string;
  newPassword: string;
}

export interface PasswordRecoveryResult {
  message: string;
  /**
   * Token de demonstração retornado apenas no modo local (quando o backend
   * ainda não está configurado via `EXPO_PUBLIC_API_URL`), permitindo testar
   * o fluxo completo de redefinição na interface web.
   */
  demoToken?: string;
}

export interface PasswordRecoveryAdapter {
  requestPasswordRecovery(
    data: PasswordRecoveryRequest
  ): Promise<PasswordRecoveryResult>;
  resetPassword(data: PasswordResetRequest): Promise<PasswordRecoveryResult>;
}

export interface PasswordRecoveryErrors {
  email?: string;
}

export interface PasswordResetErrors {
  token?: string;
  password?: string;
  confirmPassword?: string;
}

/** Tipos de negócio suportados pelo enum `BusinessType` do back-end. */
export type BusinessType = 'COMERCIO' | 'SERVICOS' | 'INDUSTRIA' | 'OUTROS';

export interface BusinessTypeOption {
  value: BusinessType;
  label: string;
}

export const BUSINESS_TYPE_OPTIONS: readonly BusinessTypeOption[] = [
  { value: 'COMERCIO', label: 'Comércio' },
  { value: 'SERVICOS', label: 'Serviços' },
  { value: 'INDUSTRIA', label: 'Indústria' },
  { value: 'OUTROS', label: 'Outros' },
] as const;

/** Contextos suportados para contas bancárias padrão (`Context` do back-end). */
export type BankAccountContext = 'PERSONAL' | 'COMPANY';

/** Dados do usuário retornados por `GET /api/auth/me`. */
export interface AuthUser {
  id: string;
  document: string | null;
  name: string;
  email: string;
  phone: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Sessão persistida localmente (token + userId + perfil básico). */
export interface AuthSession {
  token: string;
  userId: string;
  createdAt?: string;
  user?: AuthUser | null;
}

/** Payload de `POST /api/auth/login` (`LoginRequest`). */
export interface LoginRequestPayload {
  identifier: string;
  password: string;
}

/** Resposta de `POST /api/auth/login` (`AccessTokenIssueResponse`). */
export interface AccessTokenIssueResponse {
  token: string;
  createdAt: string;
}

/** Payload de `POST /api/auth/register` (`UserRegistrationRequest`). */
export interface UserRegistrationRequestPayload {
  document?: string | null;
  name: string;
  password: string;
  email: string;
  phone?: string | null;
}

/** Resposta de `POST /api/auth/register` (`UserRegistrationResponse`). */
export interface UserRegistrationResponse {
  userId: string;
  token: string;
  createdAt: string;
}

/** Payload de `POST /api/users/{userId}/companies` (`CompanyCreateRequest`). */
export interface InitialCompanyCreatePayload {
  name: string;
  fantasyName?: string | null;
  businessType: BusinessType;
  cnpj?: string | null;
  primaryCompany: boolean;
}

/** Resposta de `POST /api/users/{userId}/companies` (`CompanyResponse`). */
export interface InitialCompanyResponse {
  id: string;
  name: string;
  fantasyName: string | null;
  businessType: BusinessType;
  cnpj: string | null;
  userId: string;
  primaryCompany: boolean;
}

/** Payload composto para cadastro inicial (usuário + primeira empresa). */
export interface RegisterWithCompanyPayload {
  user: UserRegistrationRequestPayload;
  company: InitialCompanyCreatePayload;
}

/** Resultado completo do cadastro inicial com primeira empresa. */
export interface RegisterWithCompanyResult {
  session: AuthSession;
  company: InitialCompanyResponse;
}

/** Payload de `POST /api/users/{userId}/bank-accounts` (`BankAccountCreateRequest`). */
export interface DefaultBankAccountCreatePayload {
  name: string;
  financialInstitution: string;
  initialBalance: number;
  context: BankAccountContext;
}

/** Resposta de `/api/users/{userId}/bank-accounts` (`BankAccountResponse`). */
export interface DefaultBankAccount {
  id: string;
  name: string;
  financialInstitution: string;
  initialBalance: number;
  currentBalance: number;
  initialBalanceUpdatedAt?: string;
  context: BankAccountContext;
  userId: string;
}

/** Contrato de adaptador de autenticação (API real ou fallback local / F0). */
export interface AuthAdapter {
  login(payload: LoginRequestPayload): Promise<AccessTokenIssueResponse>;
  register(
    payload: UserRegistrationRequestPayload
  ): Promise<UserRegistrationResponse>;
  getMe(token: string): Promise<AuthUser>;
  createInitialCompany(
    userId: string,
    token: string,
    payload: InitialCompanyCreatePayload
  ): Promise<InitialCompanyResponse>;
  listBankAccounts(
    userId: string,
    token: string
  ): Promise<DefaultBankAccount[]>;
  createBankAccount(
    userId: string,
    token: string,
    payload: DefaultBankAccountCreatePayload
  ): Promise<DefaultBankAccount>;
}

export interface LoginFormValues {
  identifier: string;
  password: string;
}

export interface LoginFormErrors {
  identifier?: string;
  password?: string;
}

export interface SignupFormValues {
  name: string;
  document: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  companyName: string;
  fantasyName: string;
  businessType: BusinessType | '';
  companyCnpj: string;
}

export interface SignupFormErrors {
  name?: string;
  document?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
  companyName?: string;
  fantasyName?: string;
  businessType?: string;
  companyCnpj?: string;
}
