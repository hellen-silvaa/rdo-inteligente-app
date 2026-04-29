import AsyncStorage from '@react-native-async-storage/async-storage';
import { type ReactNode, createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';

type ThemeContextValue = {
  mode: ThemeMode;
  resolvedScheme: 'light' | 'dark';
  hydrated: boolean;
  setMode: (mode: ThemeMode) => void;
};

const STORAGE_KEY = '@app-emerson/theme-mode';

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme() ?? 'light';
  const [mode, setMode] = useState<ThemeMode>('system');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let mounted = true;

    const loadMode = async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        if (mounted && (saved === 'system' || saved === 'light' || saved === 'dark')) {
          setMode(saved as ThemeMode);
        }
      } catch {
        if (mounted) {
          setMode('system');
        }
      } finally {
        if (mounted) {
          setHydrated(true);
        }
      }
    };

    void loadMode();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    void AsyncStorage.setItem(STORAGE_KEY, mode).catch(() => undefined);
  }, [hydrated, mode]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      hydrated,
      resolvedScheme: mode === 'system' ? systemScheme : mode,
      setMode,
    }),
    [hydrated, mode, systemScheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeMode() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useThemeMode deve ser usado dentro de ThemeProvider.');
  }

  return context;
}