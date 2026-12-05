import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Card } from '@shared/components';
import { colors } from '@shared/constants';
import type { CategoryShare } from '../../types/overview';

const LIST_MAX_H = 230;

type CategoriesCardProps = {
  items: CategoryShare[];
  emptyText?: string;
  style?: StyleProp<ViewStyle>;
};

export function CategoriesCard({
  items,
  emptyText = 'Sem despesas neste período.',
  style,
}: CategoriesCardProps) {
  return (
    <Card style={style}>
      <Text style={styles.title}>Despesas por categoria</Text>

      {items.length === 0 ? (
        <Text style={styles.empty}>{emptyText}</Text>
      ) : (
        <ScrollView
          style={{ maxHeight: LIST_MAX_H }}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
        >
          {items.map((c, i) => (
            <View key={c.name} style={styles.item}>
              <View style={styles.itemHeader}>
                <Text style={styles.name}>{c.name}</Text>
                <Text style={styles.pct}>{Math.round(c.pct)}%</Text>
              </View>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${Math.min(100, Math.max(0, c.pct))}%`,
                      backgroundColor:
                        i < 2 ? colors.primary : colors.primarySoft,
                    },
                  ]}
                />
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 12,
  },
  empty: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: 20,
  },
  item: { marginBottom: 16 },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  name: { fontSize: 12, color: colors.text },
  pct: { fontSize: 11, fontWeight: '700', color: colors.text },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.track,
    marginTop: 8,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 3 },
});