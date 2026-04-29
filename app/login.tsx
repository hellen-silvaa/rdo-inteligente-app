import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { getAppPalette } from '@/constants/app-palette';
import { useThemeMode } from '@/contexts/theme-context';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import {
    ActivityIndicator,
    Image,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInput,
    View,
} from 'react-native';

import { useAuth } from '@/contexts/auth-context';

export default function LoginScreen() {
  const router = useRouter();
  const { user, loading, signIn, sendPasswordReset } = useAuth();
  const { resolvedScheme } = useThemeMode();
  const palette = getAppPalette(resolvedScheme);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const onSubmit = async () => {
    if (!email || !password) {
      setError('Preencha e-mail e senha.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      await signIn(email.trim(), password);
      router.replace('/(tabs)');
    } catch {
      setError('Falha no login. Verifique suas credenciais.');
    } finally {
      setSubmitting(false);
    }
  };

  const onResetPassword = async () => {
    if (!email) {
      setError('Digite seu e-mail para recuperar a senha.');
      return;
    }

    setResetting(true);
    setError(null);
    setMessage(null);

    try {
      await sendPasswordReset(email.trim());
      setMessage('Enviamos um link para redefinir sua senha no seu e-mail.');
    } catch {
      setError('Não foi possível enviar a recuperação de senha. Verifique o e-mail e tente novamente.');
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (user) {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <ThemedView style={[styles.screen, { backgroundColor: palette.background }]}> 
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.select({ ios: 'padding', android: undefined })}>
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Image source={require('@/assets/images/emersonlogo.png')} style={styles.logo} resizeMode="contain" />
          <ThemedText type="title" style={[styles.title, { color: palette.text }]}>RDO Inteligente</ThemedText>
          <ThemedText type="subtitle" style={[styles.subtitle, { color: palette.textMuted }]}> 
            Acesse com seu e-mail corporativo
          </ThemedText>

          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="E-mail"
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface }]}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Senha"
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface }]}
          />

          {error ? <ThemedText style={[styles.error, { color: palette.danger }]}>{error}</ThemedText> : null}
          {message ? <ThemedText style={[styles.message, { color: palette.success }]}>{message}</ThemedText> : null}

          <Pressable
            style={[styles.button, { borderColor: palette.primary, backgroundColor: palette.primary }, submitting && styles.buttonDisabled]}
            onPress={() => void onSubmit()}
            disabled={submitting}
          >
            {submitting ? <ActivityIndicator color={palette.primaryText} /> : <ThemedText style={[styles.buttonText, { color: palette.primaryText }]}>Entrar</ThemedText>}
          </Pressable>

          <Pressable style={styles.linkButton} onPress={() => void onResetPassword()} disabled={resetting}>
            <ThemedText style={[styles.linkText, { color: palette.primary }]}>{resetting ? 'Enviando...' : 'Esqueci minha senha'}</ThemedText>
          </Pressable>

          <Pressable style={styles.linkButton} onPress={() => router.push('/register')}>
            <ThemedText style={[styles.linkText, { color: palette.primary }]}>Criar conta</ThemedText>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 18,
    textAlign: 'center',
  },
  logo: {
    width: 180,
    height: 78,
    alignSelf: 'center',
    marginBottom: 10,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 12,
    fontSize: 16,
  },
  button: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontWeight: '600',
  },
  error: {
    marginBottom: 12,
  },
  message: {
    marginBottom: 12,
  },
  linkButton: {
    marginTop: 14,
    alignItems: 'center',
  },
  linkText: {
    fontWeight: '600',
  },
});
