/**
 * Dados iniciais coerentes para demonstração 100% front-end na branch `demo-ready`.
 * Datas são calculadas em relação ao mês atual para manter o dashboard, os gráficos
 * de 6 meses e o fluxo de caixa sempre preenchidos em qualquer data de apresentação.
 */

export const DEMO_USER_ID = '00000000-0000-4000-8000-000000000001';
export const DEMO_USER_EMAIL = 'demo@simplimei.com';
export const DEMO_USER_PASSWORD = '12345678';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Gera uma data `YYYY-MM-DD` deslocada `monthsAgo` meses a partir de hoje,
 * garantindo que no mês corrente nunca ultrapasse o dia atual.
 */
function demoIsoDate(monthsAgo: number, preferredDay: number): string {
  const now = new Date();
  const targetMonthDate = new Date(
    now.getFullYear(),
    now.getMonth() - monthsAgo,
    1
  );
  const year = targetMonthDate.getFullYear();
  const monthIndex = targetMonthDate.getMonth();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const maxDay = monthsAgo === 0 ? Math.min(now.getDate(), daysInMonth) : daysInMonth;
  const clampedDay = Math.max(1, Math.min(preferredDay, maxDay));
  return `${year}-${pad2(monthIndex + 1)}-${pad2(clampedDay)}`;
}

export interface DemoCompanySeed {
  id: string;
  name: string;
  tradeName: string | null;
  businessType: string;
  cnpj: string | null;
  email: string | null;
  isPrimary: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DemoTransactionSeed {
  id: string;
  type: 'INCOME' | 'EXPENSE';
  amount: number;
  date: string;
  description: string;
  category: string;
  categoryType: 'STANDARD' | 'CUSTOM';
  context: 'COMPANY' | 'PERSONAL';
  bankAccountId: string;
  paymentMethod: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoTransferSeed {
  id: string;
  sourceAccountId: string;
  destinationAccountId: string;
  sourceContext: 'COMPANY' | 'PERSONAL';
  destinationContext: 'COMPANY' | 'PERSONAL';
  direction: 'COMPANY_TO_PERSONAL' | 'PERSONAL_TO_COMPANY';
  amount: number;
  date: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoAccountSeed {
  id: string;
  name: string;
  financialInstitution: string | null;
  agency: string | null;
  accountNumber: string | null;
  initialBalance: number;
  currentBalance: number;
  context: 'COMPANY' | 'PERSONAL';
  companyId: string | null;
  transactionsCount: number;
  hasTransactions: boolean;
  createdAt: string;
  updatedAt: string;
}

export function createDemoCompanies(): DemoCompanySeed[] {
  const timestamp = `${demoIsoDate(5, 1)}T10:00:00.000Z`;
  return [
    {
      id: 'company-principal-1',
      name: 'Studio Criativo MEI',
      tradeName: 'Studio Criativo',
      businessType: 'Serviços',
      cnpj: '11222333000181',
      email: 'contato@studiocriativo.com.br',
      isPrimary: true,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'company-secundaria-2',
      name: 'Ateliê Express Comércio Ltda',
      tradeName: 'Ateliê Express',
      businessType: 'Comércio',
      cnpj: '45997418000153',
      email: 'vendas@atelieexpress.com.br',
      isPrimary: false,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ];
}

export function createDemoTransactions(): DemoTransactionSeed[] {
  const make = (
    id: string,
    type: 'INCOME' | 'EXPENSE',
    amount: number,
    monthsAgo: number,
    day: number,
    description: string,
    category: string,
    context: 'COMPANY' | 'PERSONAL',
    bankAccountId: string,
    paymentMethod: string | null = null
  ): DemoTransactionSeed => {
    const date = demoIsoDate(monthsAgo, day);
    const ts = `${date}T12:00:00.000Z`;
    return {
      id,
      type,
      amount: roundCurrency(amount),
      date,
      description,
      category,
      categoryType: 'STANDARD',
      context,
      bankAccountId,
      paymentMethod: type === 'EXPENSE' ? paymentMethod : null,
      createdAt: ts,
      updatedAt: ts,
    };
  };

  return [
    // Mês atual — Empresa
    make(
      'demo-tx-1',
      'INCOME',
      4850,
      0,
      2,
      'Projeto de identidade visual — Cliente Alfa',
      'Vendas',
      'COMPANY',
      'account-company-default'
    ),
    make(
      'demo-tx-2',
      'INCOME',
      2950,
      0,
      5,
      'Pacote de social media mensal — Loja Bela',
      'Vendas',
      'COMPANY',
      'account-company-default'
    ),
    make(
      'demo-tx-3',
      'INCOME',
      1650,
      0,
      8,
      'Consultoria de marca e catálogo digital',
      'Vendas',
      'COMPANY',
      'account-company-reserve'
    ),
    make(
      'demo-tx-4',
      'EXPENSE',
      980,
      0,
      3,
      'Aluguel sala compartilhada e internet',
      'Aluguel',
      'COMPANY',
      'account-company-default',
      'Boleto'
    ),
    make(
      'demo-tx-5',
      'EXPENSE',
      640.5,
      0,
      4,
      'Impressão de materiais e embalagens',
      'Fornecedores',
      'COMPANY',
      'account-company-default',
      'Pix'
    ),
    make(
      'demo-tx-6',
      'EXPENSE',
      420,
      0,
      6,
      'Anúncios pagos (Instagram e Google)',
      'Marketing',
      'COMPANY',
      'account-company-default',
      'Cartão de crédito'
    ),
    make(
      'demo-tx-7',
      'EXPENSE',
      76.6,
      0,
      7,
      'Guia DAS-MEI mensal',
      'Impostos',
      'COMPANY',
      'account-company-default',
      'Boleto'
    ),

    // Mês atual — Pessoal
    make(
      'demo-tx-8',
      'EXPENSE',
      1450,
      0,
      3,
      'Aluguel e condomínio residencial',
      'Moradia',
      'PERSONAL',
      'account-personal-default',
      'Pix'
    ),
    make(
      'demo-tx-9',
      'EXPENSE',
      685.4,
      0,
      6,
      'Supermercado e feira da semana',
      'Alimentação',
      'PERSONAL',
      'account-personal-default',
      'Cartão de débito'
    ),
    make(
      'demo-tx-10',
      'EXPENSE',
      215,
      0,
      8,
      'Combustível e deslocamentos',
      'Transporte',
      'PERSONAL',
      'account-personal-default',
      'Cartão de débito'
    ),

    // Histórico dos 5 meses anteriores (para popular o gráfico de Fluxo de Caixa 6m)
    make('demo-tx-h1', 'INCOME', 7900, 1, 10, 'Serviços de design e branding', 'Vendas', 'COMPANY', 'account-company-default'),
    make('demo-tx-h2', 'EXPENSE', 2380, 1, 15, 'Custos operacionais e fornecedores', 'Fornecedores', 'COMPANY', 'account-company-default', 'Pix'),
    make('demo-tx-h3', 'EXPENSE', 1920, 1, 18, 'Despesas pessoais do mês', 'Moradia', 'PERSONAL', 'account-personal-default', 'Pix'),

    make('demo-tx-h4', 'INCOME', 7150, 2, 12, 'Projetos fechados no mês', 'Vendas', 'COMPANY', 'account-company-default'),
    make('demo-tx-h5', 'EXPENSE', 2190, 2, 19, 'Insumos e marketing digital', 'Marketing', 'COMPANY', 'account-company-default', 'Cartão de crédito'),
    make('demo-tx-h6', 'EXPENSE', 1780, 2, 22, 'Moradia e alimentação', 'Alimentação', 'PERSONAL', 'account-personal-default', 'Cartão de débito'),

    make('demo-tx-h7', 'INCOME', 6400, 3, 9, 'Consultorias e contratos recorrentes', 'Vendas', 'COMPANY', 'account-company-default'),
    make('demo-tx-h8', 'EXPENSE', 2650, 3, 14, 'Equipamentos e aluguel', 'Equipamentos', 'COMPANY', 'account-company-default', 'Boleto'),
    make('demo-tx-h9', 'EXPENSE', 1690, 3, 20, 'Contas residenciais', 'Moradia', 'PERSONAL', 'account-personal-default', 'Pix'),

    make('demo-tx-h10', 'INCOME', 5850, 4, 11, 'Entregas de catálogo e loja', 'Vendas', 'COMPANY', 'account-company-default'),
    make('demo-tx-h11', 'EXPENSE', 1940, 4, 16, 'Fornecedores e impostos', 'Fornecedores', 'COMPANY', 'account-company-default', 'Pix'),

    make('demo-tx-h12', 'INCOME', 5200, 5, 14, 'Primeiros projetos do semestre', 'Vendas', 'COMPANY', 'account-company-default'),
    make('demo-tx-h13', 'EXPENSE', 1750, 5, 20, 'Estrutura inicial e divulgação', 'Marketing', 'COMPANY', 'account-company-default', 'Pix'),
  ];
}

export function createDemoTransfers(): DemoTransferSeed[] {
  const currentMonthDate = demoIsoDate(0, 5);
  const previousMonthDate = demoIsoDate(1, 10);

  return [
    {
      id: 'demo-transfer-1',
      sourceAccountId: 'account-company-default',
      destinationAccountId: 'account-personal-default',
      sourceContext: 'COMPANY',
      destinationContext: 'PERSONAL',
      direction: 'COMPANY_TO_PERSONAL',
      amount: 3200,
      date: currentMonthDate,
      description: 'Retirada pró-labore mensal',
      createdAt: `${currentMonthDate}T14:00:00.000Z`,
      updatedAt: `${currentMonthDate}T14:00:00.000Z`,
    },
    {
      id: 'demo-transfer-2',
      sourceAccountId: 'account-company-default',
      destinationAccountId: 'account-personal-default',
      sourceContext: 'COMPANY',
      destinationContext: 'PERSONAL',
      direction: 'COMPANY_TO_PERSONAL',
      amount: 2800,
      date: previousMonthDate,
      description: 'Pró-labore mês anterior',
      createdAt: `${previousMonthDate}T14:00:00.000Z`,
      updatedAt: `${previousMonthDate}T14:00:00.000Z`,
    },
  ];
}

export function createDemoAccounts(): DemoAccountSeed[] {
  const timestamp = `${demoIsoDate(5, 1)}T10:00:00.000Z`;
  const transactions = createDemoTransactions();
  const transfers = createDemoTransfers();

  const baseAccounts: Omit<DemoAccountSeed, 'currentBalance' | 'transactionsCount' | 'hasTransactions'>[] = [
    {
      id: 'account-company-default',
      name: 'Conta PJ Principal',
      financialInstitution: 'Inter Empresas',
      agency: '0001',
      accountNumber: '1245890-3',
      initialBalance: 4500,
      context: 'COMPANY',
      companyId: 'company-principal-1',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'account-company-reserve',
      name: 'Reserva Empresa',
      financialInstitution: 'Nubank PJ',
      agency: '0001',
      accountNumber: '8834210-1',
      initialBalance: 3200,
      context: 'COMPANY',
      companyId: 'company-principal-1',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: 'account-personal-default',
      name: 'Conta Pessoal',
      financialInstitution: 'Nubank',
      agency: '0001',
      accountNumber: '5491203-7',
      initialBalance: 2400,
      context: 'PERSONAL',
      companyId: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ];

  return baseAccounts.map((account) => {
    let balance = account.initialBalance;
    let count = 0;

    for (const tx of transactions) {
      if (tx.bankAccountId !== account.id) continue;
      balance += tx.type === 'INCOME' ? tx.amount : -tx.amount;
      count += 1;
    }

    for (const transfer of transfers) {
      if (transfer.sourceAccountId === account.id) {
        balance -= transfer.amount;
        count += 1;
      }
      if (transfer.destinationAccountId === account.id) {
        balance += transfer.amount;
        count += 1;
      }
    }

    return {
      ...account,
      currentBalance: roundCurrency(balance),
      transactionsCount: count,
      hasTransactions: count > 0,
    };
  });
}
