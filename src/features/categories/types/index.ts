/** Contexto financeiro da categoria, alinhado ao enum `Context` do back-end. */
export type CategoryContext = 'COMPANY' | 'PERSONAL';

/** Origem da categoria, alinhada ao enum `CategoryType` do back-end (`STANDARD` | `CUSTOM`). */
export type CategoryOrigin = 'STANDARD' | 'CUSTOM';

/** Tipo de lançamento atendido pela categoria (`Receita` ou `Despesa`). */
export type CategoryTransactionType = 'INCOME' | 'EXPENSE';

/**
 * Entidade de categoria financeira compartilhada entre Web e Mobile
 * (base para F4.6, F4.7, F5.1, F5.2, F5.5 e F5.6).
 */
export interface Category {
  id: string;
  /** Chave estável (`CONTEXT:nome-normalizado`) usada para reconciliar preferências entre storage local e API. */
  standardKey?: string;
  name: string;
  context: CategoryContext;
  origin: CategoryOrigin;
  transactionType: CategoryTransactionType;
  userId: string | null;
  /**
   * Indica se a categoria aparece nos seletores de lançamento (#50) e filtros (#56).
   * Categorias personalizadas são sempre ativas; categorias padrão refletem o checklist inicial (Página 3).
   */
  isActive: boolean;
  /** Quantidade de transações associadas (usado para bloqueio preventivo de exclusão). */
  transactionsCount: number;
  hasTransactions: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** Dados enviados na criação e edição de categorias personalizadas. */
export interface CategoryPayload {
  name: string;
  context: CategoryContext;
  transactionType: CategoryTransactionType;
}

/** Estado de formulário controlado no modal de criação/edição. */
export interface CategoryFormValues {
  name: string;
  context: CategoryContext | '';
  transactionType: CategoryTransactionType | '';
}

/** Erros por campo do formulário de categoria personalizada. */
export interface CategoryFormErrors {
  name?: string;
  context?: string;
  transactionType?: string;
}

/** Preferências persistidas da seleção inicial de categorias padrão (Página 3). */
export interface CategoryPreferences {
  /** Chaves estáveis (`standardKey`) das categorias padrão ativas. */
  activeStandardKeys: string[];
  /** Indica se o usuário já concluiu (ou optou por pular) o checklist inicial. */
  hasCompletedInitialSelection: boolean;
  updatedAt: string;
}

/**
 * Contrato de serviço para persistência da seleção inicial de categorias padrão.
 * Mantido desacoplado do storage para facilitar a migração futura para endpoint dedicado na API.
 */
export interface CategoryPreferencesService {
  getPreferences: (userId?: string) => Promise<CategoryPreferences>;
  savePreferences: (
    activeStandardKeys: string[],
    options?: { completedOnboarding?: boolean; userId?: string }
  ) => Promise<CategoryPreferences>;
  resetPreferences: (userId?: string) => Promise<CategoryPreferences>;
}

/** Filtros utilitários para consulta de categorias visíveis em seletores (#50 e #56). */
export interface CategoryFilterCriteria {
  context?: CategoryContext | 'ALL';
  transactionType?: CategoryTransactionType | 'ALL';
  origin?: CategoryOrigin | 'ALL';
  onlyActive?: boolean;
}
