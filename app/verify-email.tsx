import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/contexts/auth-context';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const { user, loading, refreshUser, sendVerification, signOut } = useAuth();

  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const checkVerification = async () => {
    setChecking(true);
    setError(null);
    setMessage(null);
    try {
      const refreshedUser = await refreshUser();
      if (refreshedUser?.emailVerified) {
        router.replace('/(tabs)');
      } else {
        setMessage('E-mail ainda não verificado. Confira sua caixa de entrada e spam.');
      }
    } catch {
      setError('Não foi possível atualizar o status de verificação.');
    } finally {
      setChecking(false);
    }
  };

  const resendVerification = async () => {
    setResending(true);
    setError(null);
    setMessage(null);
    try {
      await sendVerification();
      setMessage('E-mail de verificação reenviado com sucesso.');
    } catch {
      setError('Falha ao reenviar e-mail de verificação.');
    } finally {
      setResending(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/login" />;
  }

  if (user.emailVerified) {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Verifique seu e-mail</Text>
      <Text style={styles.subtitle}>Enviamos um link de verificação para:</Text>
      <Text style={styles.email}>{user.email}</Text>

      <Pressable style={styles.button} onPress={() => void checkVerification()} disabled={checking}>
        {checking ? <ActivityIndicator /> : <Text style={styles.buttonText}>Já verifiquei meu e-mail</Text>}
      </Pressable>

      <Pressable style={styles.button} onPress={() => void resendVerification()} disabled={resending}>
        {resending ? <ActivityIndicator /> : <Text style={styles.buttonText}>Reenviar e-mail</Text>}
      </Pressable>

      <Pressable style={styles.linkButton} onPress={() => void signOut()}>
        <Text style={styles.linkText}>Sair</Text>
      </Pressable>

      {message ? <Text style={styles.message}>{message}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#fff',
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
    color: '#111827',
  },
  subtitle: {
    marginTop: 8,
    color: '#4b5563',
  },
  email: {
    marginTop: 8,
    marginBottom: 18,
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  button: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 10,
    backgroundColor: '#fff',
  },
  buttonText: {
    fontWeight: '600',
    color: '#111827',
  },
  linkButton: {
    marginTop: 8,
    alignItems: 'center',
  },
  linkText: {
    fontWeight: '600',
    color: '#1d4ed8',
  },
  message: {
    marginTop: 12,
    color: '#065f46',
  },
  error: {
    marginTop: 12,
    color: '#b91c1c',
  },
});
