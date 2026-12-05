import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, FontFamily } from '@shared';
import { isLoggedIn } from '@features/auth';

/**
 * Placeholder mobile para a rota `/fluxo-de-caixa` (a interface mobile pertence à F5.6).
 */
export function CashFlowScreenMobile() {
  if (!isLoggedIn()) {
    return <Redirect href="/login" />;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Text style={styles.title}>Fluxo de caixa</Text>
        <Text style={styles.subtitle}>
          O extrato mobile completo com filtros e edição será entregue na F5.6.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  title: {
    fontFamily: FontFamily.title,
    fontSize: 22,
    color: colors.primary,
  },
  subtitle: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
