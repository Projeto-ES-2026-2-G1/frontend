import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { removeAuthSessionStorage as logOut, saveAuthSession } from '../src/features/auth/service/auth-session';

function logIn(identifier: string) {
  saveAuthSession({ userId: identifier.toLowerCase(), token: 'test-session' });
}
import {
  CategoryHasTransactionsError, StandardCategoryImmutableError,
  createCategory, updateCategory, deleteCategory, listCategories, getCategoryPreferencesService,
} from '../src/features/categories/service';
import { writeLocalTransactions } from '../src/features/transactions/service/transaction-storage';
import { filterCategories, validateCategoryForm } from '../src/features/categories/validation';

// Exercita o adaptador nativo. Apenas a ponte SQLite é substituída.
const stored = vi.hoisted(() => new Map<string, string>());
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => stored.get(key) ?? null,
    setItemSync: (key: string, value: string) => stored.set(key, value),
  },
}));
vi.mock('../src/features/categories/service/category-storage', () =>
  import('../src/features/categories/service/category-storage.native'));
const http = vi.hoisted(() => ({ get: vi.fn(), delete: vi.fn() }));
vi.mock('../src/features/auth/service/dpop', () => ({ createDpopProof: vi.fn(), clearDpopKeyPair: vi.fn() }));
vi.mock('@shared/api', () => ({ apiClient: http }));

const payload = { name: 'Consultoria', context: 'COMPANY', transactionType: 'INCOME' } as const;
const preferences = getCategoryPreferencesService();

beforeEach(() => {
  vi.stubEnv('EXPO_PUBLIC_API_URL', '');
  stored.clear();
  writeLocalTransactions([]);
  logIn('ana');
});
afterEach(() => { logOut(); vi.unstubAllEnvs(); });

it('carrega o catálogo padrão exato de cada contexto', async () => {
  const list = await listCategories();
  for (const [context, names] of Object.entries({
    COMPANY: ['Vendas', 'Estoque', 'Fornecedores', 'Aluguel', 'Funcionários', 'Impostos', 'Marketing', 'Transporte', 'Equipamentos', 'Outros'],
    PERSONAL: ['Alimentação', 'Moradia', 'Transporte', 'Saúde', 'Lazer', 'Educação', 'Compras', 'Outros'],
  })) {
    expect(list.filter(c => c.context === context && c.origin === 'STANDARD').map(c => c.name).sort()).toEqual(names.sort());
  }
});

it('preserva inclusive a seleção vazia ao entrar novamente e isola os usuários', async () => {
  await preferences.savePreferences([], { completedOnboarding: true });
  await createCategory(payload);
  logOut();
  logIn('bia');
  expect((await preferences.getPreferences()).activeStandardKeys).toHaveLength(18);
  expect(await listCategories()).toHaveLength(18);
  logOut();
  logIn('ANA');
  expect(await preferences.getPreferences()).toMatchObject({ activeStandardKeys: [], hasCompletedInitialSelection: true });
  expect(await listCategories()).toHaveLength(19);
});

it('cria, edita, filtra e exclui uma categoria personalizada', async () => {
  const created = await createCategory(payload);
  await updateCategory(created.id, { name: 'Frete', context: 'PERSONAL', transactionType: 'EXPENSE' });
  const all = await listCategories();
  const options = filterCategories(all, { onlyActive: true, context: 'PERSONAL', transactionType: 'EXPENSE', origin: 'CUSTOM' });
  expect(options.map(c => c.name)).toEqual(['Frete']);
  expect(filterCategories(options.map(c => ({ ...c, isActive: false })), { onlyActive: true })).toEqual([]);
  await deleteCategory(options[0]);
  expect(await listCategories()).toHaveLength(18);
});

it('impede edição e exclusão de categoria padrão', async () => {
  const [standard] = await listCategories();
  await expect(updateCategory(standard.id, payload)).rejects.toBeInstanceOf(StandardCategoryImmutableError);
  await expect(deleteCategory(standard)).rejects.toBeInstanceOf(StandardCategoryImmutableError);
});

it('bloqueia exclusão de personalizada com lançamento vinculado', async () => {
  const item = await createCategory(payload);
  await expect(deleteCategory({ ...item, transactionsCount: 1 })).rejects.toBeInstanceOf(CategoryHasTransactionsError);
  expect((await listCategories()).some(c => c.id === item.id)).toBe(true);
});

it('valida nome, tipo, contexto e duplicidade dentro do mesmo contexto', async () => {
  expect(Object.keys(validateCategoryForm({ name: ' ', transactionType: '', context: '' })).sort())
    .toEqual(['context', 'name', 'transactionType']);
  const all = await listCategories();
  expect(validateCategoryForm({ ...payload, name: ' vendas ' }, { existingCategories: all }).name).toBeTruthy();
  expect(validateCategoryForm({ ...payload, name: 'Vendas', context: 'PERSONAL' }, { existingCategories: all })).toEqual({});
});

it('consulta o endpoint do usuário para Empresa e Pessoal', async () => {
  vi.stubEnv('EXPO_PUBLIC_API_URL', 'https://api.example.test');
  http.get.mockResolvedValue({ data: [] });
  await listCategories({ userId: 'usuario-teste' });
  for (const context of ['COMPANY', 'PERSONAL']) {
    expect(http.get).toHaveBeenCalledWith('https://api.example.test/api/users/usuario-teste/categories', {
      headers: { Authorization: 'DPoP test-session' }, params: { context },
    });
  }
});

it('trata um vínculo identificado pelo servidor durante a exclusão', async () => {
  const item = await createCategory(payload);
  vi.stubEnv('EXPO_PUBLIC_API_URL', 'https://api.example.test');
  http.delete.mockRejectedValueOnce({ isAxiosError: true, response: { status: 409, data: {} } });
  await expect(deleteCategory(item, { userId: 'usuario-teste' })).rejects.toThrow(/transações vinculadas/);
  expect(http.delete).toHaveBeenCalledWith('https://api.example.test/api/users/usuario-teste/categories/' + item.id, {
    headers: { Authorization: 'DPoP test-session' },
  });
});

it('preserva o vínculo de um lançamento local após editar o nome da categoria', async () => {
  const item = await createCategory(payload);
  writeLocalTransactions([{
    id: 'venda', type: 'INCOME', amount: 80, date: '2026-12-05',
    description: 'Consultoria', category: item.name, categoryType: 'CUSTOM',
    context: item.context, bankAccountId: 'conta', paymentMethod: null,
  }]);
  await expect(deleteCategory(item)).rejects.toBeInstanceOf(CategoryHasTransactionsError);
  const renamed = await updateCategory(item.id, { ...payload, name: 'Projetos' });
  await expect(deleteCategory(renamed)).rejects.toBeInstanceOf(CategoryHasTransactionsError);
  writeLocalTransactions([]);
  await expect(deleteCategory(renamed)).resolves.toBeUndefined();
});
