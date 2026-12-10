import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import {
  Outfit_500Medium,
  Outfit_600SemiBold,
} from '@expo-google-fonts/outfit';
import { queryClient } from '@shared/api';
import { hydrateAppStorage } from '@shared/storage';
import { hydrateAuthSession } from '@features/auth/service/auth-session';
import { AccountProvider } from '@features/accounts';
import { CategoryProvider } from '@features/categories';
import { CompanyProvider } from '@features/companies';
import { TransactionProvider } from '@features/transactions';

// A tela só é montada com as fontes carregadas, então a splash pode
// ficar visível até lá.
SplashScreen.preventAutoHideAsync().catch(() => {
  // Em algumas plataformas (ex.: web em dev) não há splash configurada.
});

export default function RootLayout() {
  const [storageReady, setStorageReady] = useState(Platform.OS === 'web');
  const [fontsLoaded, fontsError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
    Outfit_500Medium,
    Outfit_600SemiBold,
  });

  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    let cancelled = false;
    Promise.all([hydrateAppStorage(), hydrateAuthSession()])
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setStorageReady(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const appReady = (fontsLoaded || fontsError) && storageReady;

  useEffect(() => {
    if (appReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [appReady]);

  if (!appReady) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <CompanyProvider>
          <AccountProvider>
            <CategoryProvider>
              <TransactionProvider>
                <Stack screenOptions={{ headerShown: false }} />
                <StatusBar style="auto" />
              </TransactionProvider>
            </CategoryProvider>
          </AccountProvider>
        </CompanyProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
