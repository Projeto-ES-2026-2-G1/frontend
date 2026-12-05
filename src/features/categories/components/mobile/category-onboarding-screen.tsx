import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, FontFamily } from '@shared/constants';
import { isLoggedIn } from '@features/auth';

/**
 * Placeholder Mobile do checklist inicial de categorias (entrega dedicada em F4.7 / #53).
 */
export function CategoryOnboardingScreenMobile() {
  if (!isLoggedIn()) {
    return <Redirect href="/login" />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Seleção inicial de categorias</Text>
        <Text style={styles.subtitle}>
          O checklist inicial Mobile será implementado na tarefa F4.7 (#53) reaproveitando o
          serviço compartilhado de categorias.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  title: {
    fontFamily: FontFamily.title,
    fontSize: 24,
    color: colors.primary,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: FontFamily.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textMuted,
    textAlign: 'center',
    maxWidth: 320,
  },
});
