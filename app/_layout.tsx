import { BarlowCondensed_800ExtraBold, useFonts } from '@expo-google-fonts/barlow-condensed';
import { DarkTheme, DefaultTheme, ThemeProvider, type Theme } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useMemo } from 'react';
import 'react-native-reanimated';

import { getAppPalette } from '@/constants/app-palette';
import { AuthProvider } from '@/contexts/auth-context';
import { ThemeProvider as AppThemeProvider, useThemeMode } from '@/contexts/theme-context';

// Se uma tela quebrar, o expo-router mostra esta fronteira de erro em vez de fechar o app.
export { ErrorBoundary } from 'expo-router';

function NavigationThemeBridge({ children }: { children: ReactNode }) {
  const { resolvedScheme } = useThemeMode();

  const theme = useMemo<Theme>(() => {
    const base = resolvedScheme === 'dark' ? DarkTheme : DefaultTheme;
    const palette = getAppPalette(resolvedScheme);

    return {
      ...base,
      colors: {
        ...base.colors,
        background: palette.background,
        card: palette.surface,
        text: palette.text,
        border: palette.border,
        primary: palette.primary,
        notification: palette.primary,
      },
    };
  }, [resolvedScheme]);

  return (
    <ThemeProvider value={theme}>
      {children}
      <StatusBar style={resolvedScheme === 'dark' ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  // Se a fonte falhar, o app abre com a fonte do sistema.
  const [fontsLoaded, fontError] = useFonts({ BarlowCondensed_800ExtraBold });
  if (!fontsLoaded && !fontError) return null;

  return (
    <AuthProvider>
      <AppThemeProvider>
        <NavigationThemeBridge>
          <Stack screenOptions={{ headerShown: false }} />
        </NavigationThemeBridge>
      </AppThemeProvider>
    </AuthProvider>
  );
}
