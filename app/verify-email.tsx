import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';

import { Banner, Button, Card, Heading, Loading, Muted, Screen } from '@/components/ui/kit';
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
        setMessage('E-mail ainda não verificado. Confira sua caixa de entrada e o spam.');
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
      setMessage('E-mail de verificação reenviado.');
    } catch {
      setError('Falha ao reenviar. Aguarde um pouco e tente novamente.');
    } finally {
      setResending(false);
    }
  };

  if (loading) return <Loading />;
  if (!user) return <Redirect href="/login" />;
  if (user.emailVerified) return <Redirect href="/(tabs)" />;

  return (
    <Screen center>
      <Heading title="Verifique seu e-mail" subtitle={`Enviamos um link para ${user.email}.`} />
      <Card>
        <Muted>Abra o link recebido e volte aqui. Os dados das obras só são liberados após a verificação.</Muted>
        {message ? <Banner tone="warning">{message}</Banner> : null}
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <Button title="Já verifiquei meu e-mail" onPress={() => void checkVerification()} loading={checking} />
        <Button title="Reenviar e-mail" variant="secondary" onPress={() => void resendVerification()} loading={resending} />
      </Card>
      <Button title="Sair" variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}
