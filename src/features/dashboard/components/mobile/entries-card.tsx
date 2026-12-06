import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Card } from '@shared/components';
import { colors } from '@shared/constants';
import { formatCurrency } from '@shared/utils/formatters';
import type { OverviewEntry } from '../../types/overview';

const LIST_MAX_H = 270;
const HIDDEN_AMOUNT = '••••';

function formatEntryDate(iso: string): string {
  const [, month, day] = iso.slice(0, 10).split('-');
  return day && month ? `${day}/${month}` : iso;
}

function Tag({ label, negative }: { label: string; negative?: boolean }) {
  return (
    <View
      style={[
        styles.tag,
        { backgroundColor: negative ? colors.dangerTint : colors.primaryTint },
      ]}
    >
      <Text
        style={[
          styles.tagText,
          { color: negative ? colors.danger : colors.success },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

type EntriesCardProps = {
  entries: OverviewEntry[];
  emptyText: string;
  hideAmounts?: boolean;
  onSeeAll?: () => void;
  onPressEntry?: (entry: OverviewEntry) => void;
  style?: StyleProp<ViewStyle>;
};

export function EntriesCard({
  entries,
  emptyText,
  hideAmounts = false,
  onSeeAll,
  onPressEntry,
  style,
}: EntriesCardProps) {
  return (
    <Card style={style}>
      <View style={styles.header}>
        <Text style={styles.title}>Últimos lançamentos</Text>
        {/* TODO: navegar para a lista completa de lançamentos. */}
        <TouchableOpacity onPress={onSeeAll}>
          <Text style={styles.link}>Ver todos</Text>
        </TouchableOpacity>
      </View>

      {entries.length === 0 ? (
        <Text style={styles.empty}>{emptyText}</Text>
      ) : (
        <ScrollView
          style={{ maxHeight: LIST_MAX_H }}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
        >
          {entries.map((e, i) => {
            const negative = e.amount < 0;
            return (
              <TouchableOpacity
                key={e.id}
                style={[styles.item, i > 0 && styles.divider]}
                onPress={() => onPressEntry?.(e)}
                disabled={!onPressEntry}
                activeOpacity={0.7}
              >
                <View style={styles.itemInfo}>
                  <Text style={styles.itemTitle} numberOfLines={2}>
                    {e.title}
                  </Text>
                  <View style={styles.itemMeta}>
                    <Tag label={e.category} negative={negative} />
                    <Text style={styles.itemDate}>{formatEntryDate(e.date)}</Text>
                  </View>
                </View>
                <Text
                  style={[
                    styles.amount,
                    { color: negative ? colors.danger : colors.success },
                  ]}
                >
                  {hideAmounts
                    ? HIDDEN_AMOUNT
                    : `${negative ? '- ' : '+ '}${formatCurrency(Math.abs(e.amount))}`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { fontSize: 14, fontWeight: '700', color: colors.primary },
  link: { fontSize: 11, fontWeight: '700', color: colors.primary },
  empty: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: 20,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  itemInfo: { flex: 1 },
  itemTitle: { fontSize: 12, fontWeight: '600', color: colors.text },
  itemMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  itemDate: { fontSize: 9, color: colors.textMuted, marginLeft: 6 },
  amount: { fontSize: 11, fontWeight: '700' },
  tag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  tagText: { fontSize: 9, fontWeight: '700' },
});