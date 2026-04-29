import { Redirect, useRouter } from 'expo-router';
import { FirebaseError } from 'firebase/app';
import { useMemo, useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';

import { useAuth } from '@/contexts/auth-context';
import { upsertUsuarioPerfil } from '@/services/usuarios';

const CARGO_OPTIONS = ['Engenheiro', 'Gerente', 'Fiscal', 'Adm'] as const;

function getPasswordIssues(password: string) {
  const issues: string[] = [];
  if (password.length < 8) issues.push('mínimo de 8 caracteres');
  if (!/[A-Z]/.test(password)) issues.push('uma letra maiúscula');
  if (!/[a-z]/.test(password)) issues.push('uma letra minúscula');
  if (!/[0-9]/.test(password)) issues.push('um número');
  if (!/[^A-Za-z0-9]/.test(password)) issues.push('um caractere especial');
  return issues;
}

function getRegisterErrorMessage(error: unknown) {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/email-already-in-use':
        return 'Este e-mail já está em uso. Use outro e-mail ou toque em "Já tenho conta" para entrar.';
      case 'auth/invalid-email':
        return 'E-mail inválido. Confira o formato digitado.';
      case 'auth/weak-password':
        return 'Senha fraca. Use pelo menos 8 caracteres, com letra maiúscula, minúscula, número e caractere especial.';
      case 'auth/network-request-failed':
        return 'Falha de rede. Verifique sua conexão e tente novamente.';
      default:
        return 'Não foi possível criar a conta. Tente novamente.';
    }
  }

  return 'Não foi possível criar a conta. Tente novamente.';
}

export default function RegisterScreen() {
  const router = useRouter();
  const { user, loading, signUp } = useAuth();

  const [email, setEmail] = useState('');
  const [nome, setNome] = useState('');
  const [cargo, setCargo] = useState('Engenheiro');
  const [crea, setCrea] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const passwordIssues = useMemo(() => getPasswordIssues(password), [password]);

  const onSubmit = async () => {
    if (!nome || !email || !password || !confirmPassword) {
      setError('Preencha todos os campos.');
      return;
    }

    if (!CARGO_OPTIONS.includes(cargo as (typeof CARGO_OPTIONS)[number])) {
      setError('Selecione um cargo válido.');
      return;
    }

    if (password !== confirmPassword) {
      setError('As senhas não conferem.');
      return;
    }

    if (passwordIssues.length > 0) {
      setError(`Senha inválida: faltam ${passwordIssues.join(', ')}.`);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const createdUser = await signUp(email.trim(), password);
      await upsertUsuarioPerfil({
        uid: createdUser.uid,
        email: createdUser.email ?? email.trim(),
        nome,
        cargo,
        crea: crea || null,
      });
      router.replace('/(tabs)');
    } catch (error) {
      setError(getRegisterErrorMessage(error));
    } finally {
      setSubmitting(false);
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
    <View style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.select({ ios: 'padding', android: undefined })}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.title}>Criar cadastro</Text>
            <Text style={styles.subtitle}>Use um e-mail válido para receber verificação</Text>

            <Text style={styles.label}>Nome</Text>
            <TextInput
              value={nome}
              onChangeText={setNome}
              placeholder="Nome completo"
              placeholderTextColor="#9ca3af"
              style={styles.input}
            />

            <Text style={styles.label}>Cargo</Text>
            <View style={styles.roleRow}>
              {CARGO_OPTIONS.map((option) => {
                const selected = option === cargo;
                return (
                  <Pressable
                    key={option}
                    onPress={() => setCargo(option)}
                    style={[
                      styles.roleOption,
                      selected && styles.roleOptionSelected,
                    ]}>
                    <Text style={[styles.roleOptionText, selected && styles.roleOptionTextSelected]}>{option}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>CREA (opcional)</Text>
            <TextInput
              value={crea}
              onChangeText={setCrea}
              placeholder="Ex.: 123456/D"
              placeholderTextColor="#9ca3af"
              style={styles.input}
            />

            <Text style={styles.label}>E-mail</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="seuemail@empresa.com"
              placeholderTextColor="#9ca3af"
              style={styles.input}
            />

            <Text style={styles.label}>Senha</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Digite uma senha forte"
              placeholderTextColor="#9ca3af"
              style={styles.input}
            />

            <Text style={styles.label}>Confirmar senha</Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              placeholder="Repita a senha"
              placeholderTextColor="#9ca3af"
              style={styles.input}
            />

            <Text style={styles.passwordHint}>
              Senha forte: 8+ caracteres, maiúscula, minúscula, número e especial.
            </Text>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable
              style={[styles.buttonPrimary, submitting && styles.buttonDisabled]}
              onPress={() => void onSubmit()}
              disabled={submitting}>
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonPrimaryText}>Cadastrar</Text>}
            </Pressable>

            <Pressable style={styles.buttonGhost} onPress={() => router.replace('/login')}>
              <Text style={styles.buttonGhostText}>Já tenho conta</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screen: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#111827',
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 18,
    color: '#4b5563',
  },
  label: {
    marginBottom: 6,
    fontWeight: '600',
    color: '#111827',
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    color: '#111827',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 12,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  roleOption: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  roleOptionSelected: {
    borderColor: '#2563eb',
    backgroundColor: '#dbeafe',
  },
  roleOptionText: {
    color: '#111827',
    fontWeight: '600',
  },
  roleOptionTextSelected: {
    color: '#2563eb',
  },
  passwordHint: {
    marginTop: -2,
    marginBottom: 14,
    fontSize: 12,
    color: '#6b7280',
  },
  buttonPrimary: {
    backgroundColor: '#2563eb',
    borderWidth: 1,
    borderColor: '#2563eb',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonPrimaryText: {
    fontWeight: '600',
    color: '#fff',
  },
  error: {
    color: '#b91c1c',
    marginBottom: 12,
  },
  buttonGhost: {
    marginTop: 10,
    alignItems: 'center',
    paddingVertical: 8,
  },
  buttonGhostText: {
    fontWeight: '600',
    color: '#1d4ed8',
  },
});
