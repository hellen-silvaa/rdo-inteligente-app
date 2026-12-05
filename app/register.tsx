import { Redirect, useRouter } from 'expo-router';
import { FirebaseError } from 'firebase/app';
import { useState } from 'react';

import { Banner, Button, Card, Chips, Heading, Input, Label, Loading, Muted, Screen } from '@/components/ui/kit';
import { useAuth } from '@/contexts/auth-context';
import { upsertUsuarioPerfil } from '@/services/usuarios';

// "Adm" não aparece aqui: só quem administra o Firebase pode atribuir.
const CARGO_OPTIONS = [
  { key: 'Engenheiro', label: 'Engenheiro' },
  { key: 'Gerente', label: 'Gerente' },
  { key: 'Fiscal', label: 'Fiscal' },
] as const;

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
        return 'Este e-mail já está em uso. Toque em "Já tenho conta" para entrar.';
      case 'auth/invalid-email':
        return 'E-mail inválido. Confira o formato digitado.';
      case 'auth/weak-password':
        return 'Senha fraca. Use 8+ caracteres, com maiúscula, minúscula, número e especial.';
      case 'auth/network-request-failed':
        return 'Falha de rede. Verifique sua conexão e tente novamente.';
    }
  }

  return 'Não foi possível criar a conta. Tente novamente.';
}

export default function RegisterScreen() {
  const router = useRouter();
  const { user, loading, signUp } = useAuth();

  const [email, setEmail] = useState('');
  const [nome, setNome] = useState('');
  const [cargo, setCargo] = useState<string>('Engenheiro');
  const [crea, setCrea] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    if (!nome.trim() || !email.trim() || !password || !confirmPassword) {
      setError('Preencha todos os campos obrigatórios.');
      return;
    }

    if (password !== confirmPassword) {
      setError('As senhas não conferem.');
      return;
    }

    const issues = getPasswordIssues(password);
    if (issues.length > 0) {
      setError(`Senha inválida: faltam ${issues.join(', ')}.`);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const createdUser = await signUp(email.trim(), password);
      // Se o perfil falhar, a conta já existe e ele pode ser salvo na aba Conta.
      await upsertUsuarioPerfil({
        uid: createdUser.uid,
        email: createdUser.email ?? email.trim(),
        nome,
        cargo,
        crea: crea || null,
      }).catch(() => undefined);
      router.replace('/verify-email');
    } catch (cause) {
      setError(getRegisterErrorMessage(cause));
      setSubmitting(false);
    }
  };

  if (loading) return <Loading />;
  if (user && !submitting) return <Redirect href="/(tabs)" />;

  return (
    <Screen center>
      <Heading title="Criar cadastro" subtitle="Use um e-mail válido: enviaremos um link de verificação." />
      <Card>
        <Input label="Nome" value={nome} onChangeText={setNome} placeholder="Nome completo" maxLength={120} />
        <Label>Cargo</Label>
        <Chips options={CARGO_OPTIONS} value={cargo} onChange={setCargo} />
        <Input label="CREA (opcional)" value={crea} onChangeText={setCrea} placeholder="Ex.: 123456/D" maxLength={30} />
        <Input label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="voce@empresa.com" />
        <Input label="Senha" value={password} onChangeText={setPassword} secureTextEntry placeholder="Senha forte" />
        <Input label="Confirmar senha" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry placeholder="Repita a senha" />
        <Muted>8+ caracteres, com maiúscula, minúscula, número e caractere especial.</Muted>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <Button title="Cadastrar" onPress={() => void onSubmit()} loading={submitting} />
      </Card>
      <Button title="Já tenho conta" variant="ghost" onPress={() => router.replace('/login')} />
    </Screen>
  );
}
