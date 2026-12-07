import React, { type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { colors, FontFamily, radius, shadow } from '@shared/constants';
import { Logo } from '../logo';
import { LogoText } from '../logo-text';

type FormScreenLayoutProps = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  children: ReactNode;
};

export function FormScreenLayout({
  title,
  subtitle = 'Mantenha suas finanças organizadas',
  onBack,
  children,
}: FormScreenLayoutProps) {
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerColumn}>
            <Logo size={90} />
            <LogoText size={32} style={{ marginTop: 12 }} />
            <Text style={styles.tagline}>Seu financeiro na palma da mão.</Text>
          </View>

          <View style={styles.card}>
            <TouchableOpacity
              style={styles.back}
              onPress={onBack}
              accessibilityRole="button"
            >
              <Feather name="chevron-left" size={16} color={colors.primary} />
              <Text style={styles.backText}>Voltar</Text>
            </TouchableOpacity>

            <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
              {title}
            </Text>
            <Text style={styles.subtitle}>{subtitle}</Text>

            {children}
          </View>

          <View style={styles.secure}>
            <Feather name="lock" size={13} color={colors.textMuted} />
            <Text style={styles.secureText}>Seus dados estão seguros.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: colors.background },
  container: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 390,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingTop: 48,
    paddingBottom: 24,
  },
  headerColumn: { alignItems: 'center', marginBottom: 24 },
  tagline: {
    marginTop: 8,
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: colors.textMuted,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 24,
    ...shadow,
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  backText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: colors.primary,
    marginLeft: 4,
  },
  title: { fontFamily: FontFamily.title, fontSize: 32, color: colors.primary },
  subtitle: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    color: colors.text,
    marginTop: 4,
    marginBottom: 24,
  },
  secure: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 28,
  },
  secureText: { fontFamily: FontFamily.body, fontSize: 11, color: colors.textMuted },
});