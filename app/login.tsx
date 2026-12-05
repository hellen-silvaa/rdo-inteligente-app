import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Banner, Button, Card, Heading, Input, Loading, Screen, ThemeToggle } from '@/components/ui/kit';
import { useAuth } from '@/contexts/auth-context';
import { isFirebaseConfigured } from '@/services/firebase';

export default function LoginScreen() {
  const router = useRouter();
  const { user, loading, signIn, sendPasswordReset } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const onSubmit = async () => {
    if (!email.trim() || !password) {
      setError('Preencha e-mail e senha.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      await signIn(email.trim(), password);
    } catch (cause) {
      const code = (cause as { code?: string }).code;
      setError(
        code === 'auth/too-many-requests'
          ? 'Muitas tentativas. Aguarde alguns minutos.'
          : code === 'auth/network-request-failed'
            ? 'Falha de rede. Verifique sua conexão.'
            : 'Falha no login. Verifique suas credenciais.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const onResetPassword = async () => {
    if (!email.trim()) {
      setError('Digite seu e-mail para recuperar a senha.');
      return;
    }

    setResetting(true);
    setError(null);
    setMessage(null);
    try {
      await sendPasswordReset(email.trim());
      // Mensagem neutra: não revela se o e-mail tem conta.
      setMessage('Se houver uma conta com este e-mail, enviamos o link de redefinição.');
    } catch {
      setError('Não foi possível enviar a recuperação de senha. Tente novamente.');
    } finally {
      setResetting(false);
    }
  };

  if (loading) return <Loading />;
  if (user) return <Redirect href="/(tabs)" />;

  return (
    <Screen center>
      <View style={styles.top}>
        <ThemeToggle />
      </View>
      <Heading title="Obra registrada. Dia fechado." subtitle="RDO Inteligente: clima, equipe, atividades e fotos em um só lugar." />

      {!isFirebaseConfigured ? (
        <Banner tone="warning">Firebase não configurado. Preencha o .env ou use npm run local.</Banner>
      ) : null}

      <Card>
        <Input label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="voce@empresa.com" />
        <Input label="Senha" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" placeholder="Sua senha" onSubmitEditing={() => void onSubmit()} />
        {error ? <Banner tone="danger">{error}</Banner> : null}
        {message ? <Banner tone="success">{message}</Banner> : null}
        <Button title="Entrar" onPress={() => void onSubmit()} loading={submitting} />
        <Button title="Esqueci minha senha" variant="ghost" onPress={() => void onResetPassword()} loading={resetting} />
      </Card>

      <Button title="Criar conta" variant="secondary" onPress={() => router.push('/register')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'flex-end' },
});
