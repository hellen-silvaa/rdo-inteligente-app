import { useEffect, useState } from 'react';

import { Banner, Button, Card, Chips, Heading, Input, Label, Muted, Screen, ThemeToggle } from '@/components/ui/kit';
import { useAuth } from '@/contexts/auth-context';
import { type ThemeMode, useThemeMode } from '@/contexts/theme-context';
import { getUsuarioPerfilByUid, upsertUsuarioPerfil } from '@/services/usuarios';

const CARGO_OPTIONS = [
  { key: 'Engenheiro', label: 'Engenheiro' },
  { key: 'Gerente', label: 'Gerente' },
  { key: 'Fiscal', label: 'Fiscal' },
] as const;

const THEME_OPTIONS: readonly { key: ThemeMode; label: string }[] = [
  { key: 'system', label: 'Sistema' },
  { key: 'light', label: 'Claro' },
  { key: 'dark', label: 'Escuro' },
];

export default function AccountScreen() {
  const { user, signOut } = useAuth();
  const { mode, setMode } = useThemeMode();
  const [nome, setNome] = useState('');
  const [cargo, setCargo] = useState('Engenheiro');
  const [cargoSalvo, setCargoSalvo] = useState<string | null>(null);
  const [crea, setCrea] = useState('');
  const [profileLoading, setProfileLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    let cancelled = false;

    getUsuarioPerfilByUid(user.uid)
      .then((profile) => {
        if (cancelled) return;
        setNome(profile?.nome ?? user.email?.split('@')[0] ?? '');
        setCrea(profile?.crea ?? '');
        setCargoSalvo(profile?.cargo || null);
      })
      .catch(() => !cancelled && setError('Não foi possível carregar seu perfil.'))
      .finally(() => !cancelled && setProfileLoading(false));

    return () => {
      cancelled = true;
    };
  }, [user?.email, user?.uid]);

  if (!user) return null;

  const onSaveProfile = async () => {
    if (!nome.trim()) {
      setError('Preencha o nome para salvar o perfil.');
      return;
    }

    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await upsertUsuarioPerfil({ uid: user.uid, email: user.email ?? '', nome, cargo, crea });
      setCargoSalvo((current) => current ?? cargo);
      setMessage('Perfil atualizado com sucesso.');
    } catch {
      setError('Não foi possível salvar seu perfil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Heading title="Meu perfil" subtitle={user.email ?? ''} right={<ThemeToggle />} />

      <Card>
        <Input label="Nome" value={nome} onChangeText={setNome} placeholder="Nome completo" editable={!profileLoading} maxLength={120} />
        <Label>Cargo</Label>
        {cargoSalvo ? (
          <Muted>{cargoSalvo}. Para mudar o cargo, fale com o administrador do sistema.</Muted>
        ) : (
          <>
            <Chips options={CARGO_OPTIONS} value={cargo} onChange={setCargo} />
            <Muted>Escolha com atenção: depois de salvo, só o administrador altera.</Muted>
          </>
        )}
        <Input label="CREA (opcional)" value={crea} onChangeText={setCrea} placeholder="Ex.: 123456/D" editable={!profileLoading} maxLength={30} />
        {error ? <Banner tone="danger">{error}</Banner> : null}
        {message ? <Banner tone="success">{message}</Banner> : null}
        <Button title="Salvar perfil" onPress={() => void onSaveProfile()} loading={saving || profileLoading} />
      </Card>

      <Card>
        <Label>Tema do app</Label>
        <Chips options={THEME_OPTIONS} value={mode} onChange={setMode} />
      </Card>

      <Button title="Sair" variant="secondary" icon="log-out-outline" onPress={() => void signOut()} />
    </Screen>
  );
}
