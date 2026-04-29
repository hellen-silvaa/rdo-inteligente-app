import { DarkTheme, DefaultTheme, ThemeProvider, type Theme } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ReactNode, useMemo } from 'react';
import 'react-native-reanimated';

import { AuthProvider } from '@/contexts/auth-context';
import { ThemeProvider as AppThemeProvider, useThemeMode } from '@/contexts/theme-context';

function NavigationThemeBridge({ children }: { children: ReactNode }) {
  const { resolvedScheme } = useThemeMode();

  const theme = useMemo<Theme>(() => {
    const base = resolvedScheme === 'dark' ? DarkTheme : DefaultTheme;

    return {
      ...base,
      colors: {
        ...base.colors,
        background: resolvedScheme === 'dark' ? '#0f172a' : '#f8fafc',
        card: resolvedScheme === 'dark' ? '#111827' : '#ffffff',
        text: resolvedScheme === 'dark' ? '#f8fafc' : '#111827',
        border: resolvedScheme === 'dark' ? '#334155' : '#d1d5db',
        primary: '#2563eb',
        notification: '#2563eb',
      },
    };
  }, [resolvedScheme]);

  return <ThemeProvider value={theme}>{children}</ThemeProvider>;
}

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <AuthProvider>
      <AppThemeProvider>
        <NavigationThemeBridge>
        <Stack>
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="register" options={{ headerShown: false }} />
          <Stack.Screen name="verify-email" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
        </Stack>
        <StatusBar style="auto" />
        </NavigationThemeBridge>
      </AppThemeProvider>
    </AuthProvider>
  );
}
