import type {
  Category,
  CategoryContext,
  CategoryFilterCriteria,
  CategoryFormErrors,
  CategoryFormValues,
  CategoryOrigin,
  CategoryPayload,
  CategoryTransactionType,
} from '../types';

export const CATEGORY_NAME_MIN_LENGTH = 2;
export const CATEGORY_NAME_MAX_LENGTH = 100;

export function normalizeCategoryNameForComparison(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function getCategoryContextLabel(context: CategoryContext): string {
  return context === 'COMPANY' ? 'Empresa' : 'Pessoal';
}

export function getCategoryTransactionTypeLabel(
  transactionType: CategoryTransactionType
): string {
  return transactionType === 'INCOME' ? 'Receita' : 'Despesa';
}

export function getCategoryOriginLabel(origin: CategoryOrigin): string {
  return origin === 'STANDARD' ? 'Padrão' : 'Personalizada';
}

export function isStandardCategory(category: Pick<Category, 'origin'>): boolean {
  return category.origin === 'STANDARD';
}

export function isCustomCategory(category: Pick<Category, 'origin'>): boolean {
  return category.origin === 'CUSTOM';
}

export function categoryHasLinkedTransactions(
  category: Pick<Category, 'hasTransactions' | 'transactionsCount'>
): boolean {
  return Boolean(category.hasTransactions) || category.transactionsCount > 0;
}

/**
 * Converte uma categoria em edição (ou `null` para criação) nos valores iniciais do formulário.
 */
export function toCategoryFormValues(
  category: Category | null,
  defaultContext: CategoryContext = 'COMPANY',
  defaultTransactionType: CategoryTransactionType = 'EXPENSE'
): CategoryFormValues {
  if (!category) {
    return {
      name: '',
      context: defaultContext,
      transactionType: defaultTransactionType,
    };
  }

  return {
    name: category.name,
    context: category.context,
    transactionType: category.transactionType,
  };
}

/**
 * Valida o formulário de categoria personalizada (nome, tipo e contexto obrigatórios),
 * incluindo verificação opcional de duplicidade no mesmo contexto.
 */
export function validateCategoryForm(
  values: CategoryFormValues,
  options?: {
    existingCategories?: Category[];
    editingCategoryId?: string | null;
  }
): CategoryFormErrors {
  const errors: CategoryFormErrors = {};
  const trimmedName = values.name.trim();

  if (!trimmedName) {
    errors.name = 'Informe o nome da categoria.';
  } else if (trimmedName.length < CATEGORY_NAME_MIN_LENGTH) {
    errors.name = `O nome deve ter pelo menos ${CATEGORY_NAME_MIN_LENGTH} caracteres.`;
  } else if (trimmedName.length > CATEGORY_NAME_MAX_LENGTH) {
    errors.name = `O nome pode ter no máximo ${CATEGORY_NAME_MAX_LENGTH} caracteres.`;
  }

  if (values.transactionType !== 'INCOME' && values.transactionType !== 'EXPENSE') {
    errors.transactionType = 'Selecione se a categoria é de Receita ou Despesa.';
  }

  if (values.context !== 'COMPANY' && values.context !== 'PERSONAL') {
    errors.context = 'Selecione o contexto (Empresa ou Pessoal).';
  }

  if (
    !errors.name &&
    !errors.context &&
    values.context &&
    options?.existingCategories &&
    options.existingCategories.length > 0
  ) {
    const normalizedCandidate = normalizeCategoryNameForComparison(trimmedName);
    const hasDuplicate = options.existingCategories.some(
      (item) =>
        item.id !== options.editingCategoryId &&
        item.context === values.context &&
        normalizeCategoryNameForComparison(item.name) === normalizedCandidate
    );

    if (hasDuplicate) {
      errors.name = `Já existe uma categoria "${trimmedName}" no contexto ${getCategoryContextLabel(values.context)}.`;
    }
  }

  return errors;
}

export function hasCategoryFormErrors(errors: CategoryFormErrors): boolean {
  return Boolean(errors.name || errors.context || errors.transactionType);
}

/**
 * Converte valores validados do formulário no payload enviado ao serviço.
 */
export function toCategoryPayload(values: CategoryFormValues): CategoryPayload {
  return {
    name: values.name.trim(),
    context: values.context === 'PERSONAL' ? 'PERSONAL' : 'COMPANY',
    transactionType: values.transactionType === 'INCOME' ? 'INCOME' : 'EXPENSE',
  };
}

/**
 * Filtra categorias conforme contexto, tipo, origem e visibilidade ativa.
 * Usado pela tela de gestão e pelos seletores compartilhados (#50 e #56).
 */
export function filterCategories(
  categories: Category[],
  criteria: CategoryFilterCriteria = {}
): Category[] {
  const {
    context = 'ALL',
    transactionType = 'ALL',
    origin = 'ALL',
    onlyActive = false,
  } = criteria;

  return categories.filter((category) => {
    if (onlyActive && !category.isActive) return false;
    if (context !== 'ALL' && category.context !== context) return false;
    if (transactionType !== 'ALL' && category.transactionType !== transactionType) {
      return false;
    }
    if (origin !== 'ALL' && category.origin !== origin) return false;
    return true;
  });
}

/**
 * Ordena categorias mantendo padrão primeiro (na ordem do seed/alfabética) ou personalizadas destacadas,
 * com desempate alfabético em PT-BR.
 */
export function sortCategories(categories: Category[]): Category[] {
  return [...categories].sort((a, b) => {
    if (a.origin !== b.origin) {
      return a.origin === 'STANDARD' ? -1 : 1;
    }
    if (a.origin === 'STANDARD' && a.name === 'Outros' && b.name !== 'Outros') {
      return 1;
    }
    if (b.origin === 'STANDARD' && b.name === 'Outros' && a.name !== 'Outros') {
      return -1;
    }
    return a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
  });
}
