import type {
  Category,
  CategoryContext,
  CategoryTransactionType,
} from '../types';

export interface StandardCategorySeed {
  id: string;
  name: string;
  context: CategoryContext;
  transactionType: CategoryTransactionType;
}

/**
 * Gera uma chave estável (`CONTEXT:nome-sem-acento`) para identificar categorias padrão
 * de maneira independente do UUID gerado pelo banco de dados ou pelo fallback local.
 */
export function buildStandardCategoryKey(
  context: CategoryContext,
  name: string
): string {
  const normalizedName = name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');

  return `${context}:${normalizedName}`;
}

/**
 * Categorias padrão exatamente alinhadas à migration `V7__create_categories_table.sql` (backend#16):
 * - Empresa (10): Vendas, Estoque, Fornecedores, Aluguel, Funcionários, Impostos,
 *   Marketing, Transporte, Equipamentos, Outros.
 * - Pessoal (8): Alimentação, Moradia, Transporte, Saúde, Lazer, Educação, Compras, Outros.
 */
export const STANDARD_CATEGORY_SEEDS: readonly StandardCategorySeed[] = [
  // Empresa (COMPANY)
  { id: 'std-company-vendas', name: 'Vendas', context: 'COMPANY', transactionType: 'INCOME' },
  { id: 'std-company-estoque', name: 'Estoque', context: 'COMPANY', transactionType: 'EXPENSE' },
  { id: 'std-company-fornecedores', name: 'Fornecedores', context: 'COMPANY', transactionType: 'EXPENSE' },
  { id: 'std-company-aluguel', name: 'Aluguel', context: 'COMPANY', transactionType: 'EXPENSE' },
  { id: 'std-company-funcionarios', name: 'Funcionários', context: 'COMPANY', transactionType: 'EXPENSE' },
  { id: 'std-company-impostos', name: 'Impostos', context: 'COMPANY', transactionType: 'EXPENSE' },
  { id: 'std-company-marketing', name: 'Marketing', context: 'COMPANY', transactionType: 'EXPENSE' },
  { id: 'std-company-transporte', name: 'Transporte', context: 'COMPANY', transactionType: 'EXPENSE' },
  { id: 'std-company-equipamentos', name: 'Equipamentos', context: 'COMPANY', transactionType: 'EXPENSE' },
  { id: 'std-company-outros', name: 'Outros', context: 'COMPANY', transactionType: 'EXPENSE' },

  // Pessoal (PERSONAL)
  { id: 'std-personal-alimentacao', name: 'Alimentação', context: 'PERSONAL', transactionType: 'EXPENSE' },
  { id: 'std-personal-moradia', name: 'Moradia', context: 'PERSONAL', transactionType: 'EXPENSE' },
  { id: 'std-personal-transporte', name: 'Transporte', context: 'PERSONAL', transactionType: 'EXPENSE' },
  { id: 'std-personal-saude', name: 'Saúde', context: 'PERSONAL', transactionType: 'EXPENSE' },
  { id: 'std-personal-lazer', name: 'Lazer', context: 'PERSONAL', transactionType: 'EXPENSE' },
  { id: 'std-personal-educacao', name: 'Educação', context: 'PERSONAL', transactionType: 'EXPENSE' },
  { id: 'std-personal-compras', name: 'Compras', context: 'PERSONAL', transactionType: 'EXPENSE' },
  { id: 'std-personal-outros', name: 'Outros', context: 'PERSONAL', transactionType: 'EXPENSE' },
] as const;

const STANDARD_TYPE_BY_KEY = new Map<string, CategoryTransactionType>(
  STANDARD_CATEGORY_SEEDS.map((seed) => [
    buildStandardCategoryKey(seed.context, seed.name),
    seed.transactionType,
  ])
);

export const ALL_STANDARD_CATEGORY_KEYS: readonly string[] = STANDARD_CATEGORY_SEEDS.map(
  (seed) => buildStandardCategoryKey(seed.context, seed.name)
);

/**
 * Resolve o tipo padrão (`INCOME` ou `EXPENSE`) esperado para uma categoria padrão
 * quando o back-end ainda não retorna o campo de tipo de movimentação.
 */
export function resolveDefaultStandardTransactionType(
  context: CategoryContext,
  name: string
): CategoryTransactionType {
  return STANDARD_TYPE_BY_KEY.get(buildStandardCategoryKey(context, name)) ?? 'EXPENSE';
}

/**
 * Constrói a lista inicial de categorias padrão como entidades `Category` completas.
 */
export function buildDefaultStandardCategories(): Category[] {
  return STANDARD_CATEGORY_SEEDS.map((seed) => ({
    id: seed.id,
    standardKey: buildStandardCategoryKey(seed.context, seed.name),
    name: seed.name,
    context: seed.context,
    origin: 'STANDARD',
    transactionType: seed.transactionType,
    userId: null,
    isActive: true,
    transactionsCount: 0,
    hasTransactions: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }));
}
