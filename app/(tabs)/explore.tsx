import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/contexts/auth-context';
import { type ThemeMode, useThemeMode } from '@/contexts/theme-context';
import { getUsuarioPerfilByEmail, getUsuarioPerfilByUid, upsertUsuarioPerfil } from '@/services/usuarios';

const CARGO_OPTIONS = ['Engenheiro', 'Gerente', 'Fiscal', 'Adm'] as const;

export default function AccountScreen() {
  const { user, loading, signOut } = useAuth();
  const { mode, setMode, resolvedScheme } = useThemeMode();
  const [nome, setNome] = useState('');
  const [cargo, setCargo] = useState('');
  const [crea, setCrea] = useState('');
  const [profileLoading, setProfileLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isDark = resolvedScheme === 'dark';

  const palette = {
    background: isDark ? '#0f172a' : '#f8fafc',
    card: isDark ? '#111827' : '#ffffff',
    text: isDark ? '#f8fafc' : '#111827',
    muted: isDark ? '#cbd5e1' : '#6b7280',
    border: isDark ? '#334155' : '#d1d5db',
    primary: '#2563eb',
    primarySoft: isDark ? '#1d4ed8' : '#dbeafe',
    danger: '#dc2626',
  };

  const themeOptions: { key: ThemeMode; label: string }[] = [
    { key: 'system', label: 'Sistema' },
    { key: 'light', label: 'Claro' },
    { key: 'dark', label: 'Escuro' },
  ];

  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      if (!user?.uid) {
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);
      setError(null);

      try {
        let profile = await getUsuarioPerfilByUid(user.uid);
        if (!profile && user.email) {
          profile = await getUsuarioPerfilByEmail(user.email);
        }

        if (cancelled) {
          return;
        }

        if (profile) {
          setNome(profile.nome);
          setCargo(profile.cargo);
          setCrea(profile.crea ?? '');
        } else {
          setNome(user.email?.split('@')[0] ?? '');
          setCargo('');
          setCrea('');
        }
      } catch {
        if (!cancelled) {
          setError('Não foi possível carregar seu perfil.');
        }
      } finally {
        if (!cancelled) {
          setProfileLoading(false);
        }
      }
    };

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, [user?.email, user?.uid]);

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

  const onSaveProfile = async () => {
    if (!nome.trim()) {
      setError('Preencha nome para salvar o perfil.');
      return;
    }

    if (!CARGO_OPTIONS.includes(cargo as (typeof CARGO_OPTIONS)[number])) {
      setError('Selecione um cargo válido para salvar o perfil.');
      return;
    }

    setSavingProfile(true);
    setError(null);
    setMessage(null);

    try {
      await upsertUsuarioPerfil({
        uid: user.uid,
        email: user.email ?? '',
        nome,
        cargo,
        crea,
      });
      setMessage('Perfil atualizado com sucesso.');
    } catch {
      setError('Não foi possível salvar seu perfil.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: palette.background }]}
      contentContainerStyle={styles.containerContent}
      showsVerticalScrollIndicator={false}>
      <Text style={[styles.title, { color: palette.text }]}>Meu Perfil</Text>
      <Text style={[styles.label, { color: palette.muted }]}>Usuário autenticado</Text>
      <Text style={[styles.email, { color: palette.text }]}>{user.email}</Text>

      <View style={[styles.themeCard, { backgroundColor: palette.card, borderColor: palette.border }]}> 
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Dados do perfil</Text>
        <Text style={[styles.themeHint, { color: palette.muted }]}>Use estes dados para permissões e assinaturas (função para exemplificar como funcionaria cada perfil, esses dados são cadastrados na hora)</Text>

        {profileLoading ? (
          <View style={styles.profileLoadingRow}>
            <ActivityIndicator size="small" />
            <Text style={[styles.themeHint, { color: palette.muted }]}>Carregando perfil...</Text>
          </View>
        ) : (
          <>
            <TextInput
              value={nome}
              onChangeText={setNome}
              placeholder="Nome completo"
              placeholderTextColor={palette.muted}
              style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.background }]}
            />

            <Text style={[styles.label, { color: palette.muted }]}>Cargo</Text>
            <View style={styles.roleRow}>
              {CARGO_OPTIONS.map((option) => {
                const selected = option === cargo;
                return (
                  <Pressable
                    key={option}
                    onPress={() => setCargo(option)}
                    style={[
                      styles.roleOption,
                      {
                        borderColor: selected ? palette.primary : palette.border,
                        backgroundColor: selected ? palette.primarySoft : 'transparent',
                      },
                    ]}>
                    <Text style={[styles.roleOptionText, { color: selected ? palette.primary : palette.text }]}>{option}</Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={crea}
              onChangeText={setCrea}
              placeholder="CREA (opcional)"
              placeholderTextColor={palette.muted}
              style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.background }]}
            />

            {error ? <Text style={[styles.error, { color: palette.danger }]}>{error}</Text> : null}
            {message ? <Text style={[styles.success, { color: palette.primary }]}>{message}</Text> : null}

            <Pressable
              onPress={() => void onSaveProfile()}
              style={[styles.saveProfileButton, { backgroundColor: palette.primary }, savingProfile && styles.buttonDisabled]}
              disabled={savingProfile}>
              {savingProfile ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveProfileButtonText}>Salvar perfil</Text>
              )}
            </Pressable>
          </>
        )}
      </View>

      <View style={[styles.themeCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Tema do app</Text>
        <Text style={[styles.themeHint, { color: palette.muted }]}>Escolha o modo de exibição</Text>

        <View style={styles.themeRow}>
          {themeOptions.map((option) => {
            const selected = option.key === mode;
            return (
              <Pressable
                key={option.key}
                onPress={() => setMode(option.key)}
                style={[
                  styles.themeOption,
                  {
                    borderColor: selected ? palette.primary : palette.border,
                    backgroundColor: selected ? palette.primarySoft : 'transparent',
                  },
                ]}>
                <Text style={[styles.themeOptionText, { color: selected ? palette.primary : palette.text }]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Pressable style={[styles.button, { borderColor: palette.border, backgroundColor: palette.card }]} onPress={() => void signOut()}>
        <Text style={[styles.buttonText, { color: palette.danger }]}>Sair</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  containerContent: {
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 32,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 20,
  },
  label: {
    marginBottom: 2,
  },
  email: {
    marginTop: 6,
    fontSize: 17,
    fontWeight: '600',
  },
  themeCard: {
    marginTop: 24,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  profileLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  themeHint: {
    marginTop: 4,
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    marginBottom: 10,
  },
  roleOption: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  roleOptionText: {
    fontWeight: '600',
  },
  error: {
    marginBottom: 8,
    fontWeight: '600',
  },
  success: {
    marginBottom: 8,
    fontWeight: '600',
  },
  saveProfileButton: {
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 6,
  },
  saveProfileButtonText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  themeOption: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  themeOptionText: {
    fontWeight: '600',
  },
  button: {
    marginTop: 28,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonText: {
    fontWeight: '600',
  },
});
