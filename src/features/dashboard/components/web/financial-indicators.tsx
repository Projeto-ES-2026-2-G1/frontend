import React from 'react';
import { StyleSheet, View } from 'react-native';
import { formatCurrency } from '@shared';
import { IndicatorCard, type IndicatorCardProps } from './indicator-card';

export interface FinancialIndicatorsProps {
  /** Nota do indicador "Saldo atual", que muda com o contexto selecionado. */
  saldoNote: string;
  /** Saldo consolidado das contas visíveis no contexto atual. */
  saldoAtual?: number;
  /** Total de receitas no período. */
  receitas?: number;
  /** Total de despesas no período. */
  despesas?: number;
  /** Resultado do período (`receitas - despesas`). */
  resultado?: number;
  /** Total de retiradas para uso pessoal no período. */
  retiradas?: number;
  /** Quantidade de retiradas para uso pessoal no período. */
  retiradasCount?: number;
  /** Atalho opcional para abrir `/contas` ao clicar no card "Saldo atual". */
  onPressSaldo?: () => void;
  /** Atalho opcional para registrar retirada no card "Retiradas para uso pessoal". */
  onPressRetiradas?: () => void;
  /** Colunas por linha (3 ≥ 1100px, 2 > 800px, 1 ≤ 800px, como no site). */
  columns: 1 | 2 | 3;
}

/**
 * Seção "Resumo financeiro" do dashboard (`.resumo` no dashboard.css).
 */
export function FinancialIndicators({
  saldoNote,
  saldoAtual = 0,
  receitas = 0,
  despesas = 0,
  resultado = 0,
  retiradas = 0,
  retiradasCount = 0,
  onPressSaldo,
  onPressRetiradas,
  columns,
}: FinancialIndicatorsProps) {
  const resultadoNote =
    resultado > 0
      ? 'Superávit no mês'
      : resultado < 0
        ? 'Déficit no mês'
        : 'Receitas menos despesas';

  const retiradasNote =
    retiradasCount > 0
      ? `${retiradasCount} ${retiradasCount === 1 ? 'retirada neste mês' : 'retiradas neste mês'}`
      : 'Da empresa, neste mês';

  const items: IndicatorCardProps[] = [
    {
      label: 'Saldo atual',
      value: formatCurrency(saldoAtual),
      note: saldoNote,
      variant: 'dark',
      onPress: onPressSaldo,
      actionLabel: onPressSaldo ? 'Ver contas' : undefined,
    },
    { label: 'Receitas', value: formatCurrency(receitas), note: 'Neste mês' },
    { label: 'Despesas', value: formatCurrency(despesas), note: 'Neste mês' },
    {
      label: 'Resultado do período',
      value: formatCurrency(resultado),
      note: resultadoNote,
    },
    { label: 'A receber', value: formatCurrency(0), note: 'Próximos dias', variant: 'light' },
    {
      label: 'Retiradas para uso pessoal',
      value: formatCurrency(retiradas),
      note: retiradasNote,
      onPress: onPressRetiradas,
      actionLabel: onPressRetiradas ? 'Transferir' : undefined,
    },
  ];

  // O site usa grid com N colunas; aqui as linhas são fatiadas
  // para reproduzir o mesmo arranjo de cards.
  const rows: IndicatorCardProps[][] = [];
  for (let index = 0; index < items.length; index += columns) {
    rows.push(items.slice(index, index + columns));
  }

  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row.map(({ label }) => label).join('|')} style={styles.row}>
          {row.map((item) => (
            <IndicatorCard key={item.label} {...item} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // .resumo: grid com gap 19px.
  grid: {
    gap: 19,
  },
  row: {
    flexDirection: 'row',
    gap: 19,
  },
});
