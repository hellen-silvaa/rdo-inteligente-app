import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { useWindowDimensions } from 'react-native';

import { Loading, usePalette } from '@/components/ui/kit';
import { useAuth } from '@/contexts/auth-context';

export default function TabLayout() {
  const palette = usePalette();
  const { user, loading } = useAuth();
  // No computador a navegação vai para a lateral; no celular fica embaixo.
  const desktop = useWindowDimensions().width >= 900;

  if (loading) return <Loading />;
  if (!user) return <Redirect href="/login" />;
  if (!user.emailVerified) return <Redirect href="/verify-email" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: desktop ? 'left' : 'bottom',
        tabBarVariant: desktop ? 'material' : 'uikit',
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: { backgroundColor: palette.background, borderColor: palette.border },
        tabBarActiveTintColor: palette.accent,
        tabBarInactiveTintColor: palette.textMuted,
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Obras', tabBarIcon: ({ color, size }) => <Ionicons name="business" color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="explore"
        options={{ title: 'Conta', tabBarIcon: ({ color, size }) => <Ionicons name="person-circle" color={color} size={size} /> }}
      />
    </Tabs>
  );
}
