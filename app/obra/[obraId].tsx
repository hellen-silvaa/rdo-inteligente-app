import { Ionicons } from '@expo/vector-icons';
import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Modal,
    Pressable,
    RefreshControl,
    StyleSheet,
    Text,
    TextInput,
    View
} from 'react-native';

import { getAppPalette } from '@/constants/app-palette';
import { useAuth } from '@/contexts/auth-context';
import { useThemeMode } from '@/contexts/theme-context';
import { deleteDiarioObra, getDiariosByObraId, getObraById, updateDiarioObra, type DiarioObra } from '@/services/diario-rdos';
import { exportDiarioToPdf } from '@/services/rdo-pdf';
import { getUsuarioPerfilByEmail, getUsuarioPerfilByUid } from '@/services/usuarios';

function normalizeRole(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function hasEditPermission(cargo: string | null) {
  if (!cargo) {
    return false;
  }

  const normalized = normalizeRole(cargo);
  if (normalized === 'adm' || normalized.includes('administrador')) {
    return false;
  }

  return normalized.includes('engenheiro') || normalized.includes('gerente');
}

function hasDeletePermission(cargo: string | null) {
  if (!cargo) {
    return false;
  }

  const normalized = normalizeRole(cargo);
  return normalized === 'adm' || normalized.includes('administrador');
}

function formatDateLabel(iso: string | null) {
  if (!iso) {
    return 'Data não informada';
  }

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return 'Data não informada';
  }

  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ObraDiariosScreen() {
  const { user, loading } = useAuth();
  const { resolvedScheme } = useThemeMode();
  const palette = getAppPalette(resolvedScheme);
  const router = useRouter();
  const { obraId } = useLocalSearchParams<{ obraId?: string }>();

  const [obraNome, setObraNome] = useState('Obra');
  const [diarios, setDiarios] = useState<DiarioObra[]>([]);
  const [editingTexts, setEditingTexts] = useState<Record<string, string>>({});
  const [loadingPage, setLoadingPage] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [canEditRdo, setCanEditRdo] = useState(false);
  const [canDeleteRdo, setCanDeleteRdo] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [userCargo, setUserCargo] = useState<string | null>(null);
  const [diarioToDelete, setDiarioToDelete] = useState<DiarioObra | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isDeleteOnlyProfile = !profileLoading && canDeleteRdo && !canEditRdo;

  const resolvedObraId = useMemo(() => {
    if (Array.isArray(obraId)) {
      return obraId[0];
    }

    return obraId;
  }, [obraId]);

  const loadData = useCallback(async (isRefresh = false) => {
    if (!resolvedObraId) {
      setError('Obra não encontrada.');
      setLoadingPage(false);
      return;
    }

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoadingPage(true);
    }

    setError(null);
    setSuccess(null);

    try {
      const [obra, diariosList] = await Promise.all([getObraById(resolvedObraId), getDiariosByObraId(resolvedObraId)]);
      if (obra) {
        setObraNome(obra.nome_obra);
      }
      setDiarios(diariosList);
      setEditingTexts(
        diariosList.reduce<Record<string, string>>((acc, diario) => {
          acc[diario.id] = diario.atividadesDia;
          return acc;
        }, {}),
      );
    } catch {
      setError('Não foi possível carregar os RDOs desta obra.');
    } finally {
      setLoadingPage(false);
      setRefreshing(false);
    }
  }, [resolvedObraId]);

  useEffect(() => {
    if (!loading) {
      void loadData();
    }
  }, [loading, loadData]);

  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      if (!user?.uid) {
        setCanEditRdo(false);
        setCanDeleteRdo(false);
        setUserCargo(null);
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);

      try {
        let profile = await getUsuarioPerfilByUid(user.uid);
        if (!profile && user.email) {
          profile = await getUsuarioPerfilByEmail(user.email);
        }

        if (cancelled) {
          return;
        }

        const cargo = profile?.cargo ?? null;
        setUserCargo(cargo);
        setCanEditRdo(hasEditPermission(cargo));
        setCanDeleteRdo(hasDeletePermission(cargo));
      } catch {
        if (!cancelled) {
          setCanEditRdo(false);
          setCanDeleteRdo(false);
          setUserCargo(null);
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

  const onSave = async (diario: DiarioObra) => {
    if (!canEditRdo) {
      setError('Somente engenheiro ou gerente podem editar e salvar RDO.');
      return;
    }

    const text = editingTexts[diario.id]?.trim() ?? '';
    if (!text) {
      setError('O texto do RDO não pode ficar vazio.');
      return;
    }

    setSavingId(diario.id);
    setError(null);
    setSuccess(null);

    try {
      await updateDiarioObra(diario.id, text);
      setDiarios((current) => current.map((item) => (item.id === diario.id ? { ...item, atividadesDia: text } : item)));
      setSuccess(`RDO #${diario.rdoNumero} atualizado com sucesso.`);
    } catch {
      setError('Falha ao atualizar o RDO.');
    } finally {
      setSavingId(null);
    }
  };

  const onExport = async (diario: DiarioObra) => {
    try {
      const currentText = editingTexts[diario.id] ?? diario.atividadesDia;
      await exportDiarioToPdf(obraNome, {
        ...diario,
        atividadesDia: currentText,
      });
    } catch {
      setError('Não foi possível gerar o PDF deste RDO.');
    }
  };

  const onConfirmDelete = async () => {
    if (!diarioToDelete) {
      return;
    }

    const targetObraId = diarioToDelete.obraId || resolvedObraId;
    if (!targetObraId) {
      setError('Não foi possível identificar a obra deste RDO para exclusão.');
      return;
    }

    if (!canDeleteRdo) {
      setError('Somente usuário com cargo Adm pode excluir RDO.');
      return;
    }

    setDeletingId(diarioToDelete.id);
    setError(null);
    setSuccess(null);

    try {
      await deleteDiarioObra(diarioToDelete.id, targetObraId);
      setSuccess(`RDO #${diarioToDelete.rdoNumero} excluído com sucesso.`);
      setDiarioToDelete(null);
      await loadData(true);
    } catch {
      setError('Não foi possível excluir o RDO.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}> 
      <Stack.Screen options={{ title: obraNome }} />

      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: palette.text }]}>{obraNome}</Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>RDOs em ordem de registro</Text>
        </View>

        <Pressable style={[styles.backButton, { borderColor: palette.border, backgroundColor: palette.surface }]} onPress={() => router.back()}>
          <Text style={[styles.backButtonText, { color: palette.text }]}>Voltar</Text>
        </Pressable>
      </View>

      {error ? <Text style={[styles.error, { color: palette.danger }]}>{error}</Text> : null}
      {success ? <Text style={[styles.success, { color: palette.success }]}>{success}</Text> : null}
      {isDeleteOnlyProfile ? (
        <Text style={[styles.warning, { color: palette.warningText }]}>
          Perfil Adm ativo: você pode apenas apagar RDO. Edição e salvamento estão bloqueados.
        </Text>
      ) : null}
      {!profileLoading && !canEditRdo && !canDeleteRdo ? (
        <Text style={[styles.warning, { color: palette.warningText }]}>
          Edição bloqueada para o cargo atual ({userCargo ?? 'não informado'}). Apenas engenheiro e gerente podem salvar alterações.
        </Text>
      ) : null}

      {loadingPage ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
        </View>
      ) : (
        <FlatList
          data={diarios}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadData(true)} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={<Text style={[styles.empty, { color: palette.textMuted }]}>Nenhum RDO encontrado para esta obra.</Text>}
          renderItem={({ item }) => (
            <View style={[styles.card, { borderColor: palette.border, backgroundColor: palette.surface }]}>
              <View style={styles.cardHeader}>
                <View>
                  <Text style={[styles.cardTitle, { color: palette.text }]}>RDO #{item.rdoNumero}</Text>
                  <Text style={[styles.cardMeta, { color: palette.textMuted }]}>{formatDateLabel(item.dataRegistroIso)}</Text>
                </View>

                {canDeleteRdo ? (
                  <Pressable
                    style={[
                      styles.deleteIconButton,
                      { borderColor: palette.danger, backgroundColor: palette.chipBackground },
                      deletingId === item.id && styles.buttonDisabled,
                    ]}
                    onPress={() => setDiarioToDelete(item)}
                    disabled={deletingId === item.id}>
                    <Ionicons name="trash-outline" size={20} color={palette.danger} />
                  </Pressable>
                ) : null}
              </View>

              <Text style={[styles.fieldLabel, { color: palette.text }]}>Editar RDO</Text>
              <TextInput
                value={editingTexts[item.id] ?? item.atividadesDia}
                onChangeText={(text) =>
                  setEditingTexts((current) => ({
                    ...current,
                    [item.id]: text,
                  }))
                }
                multiline
                editable={canEditRdo}
                placeholderTextColor={palette.textMuted}
                style={[styles.textArea, { borderColor: palette.border, color: palette.text, backgroundColor: palette.background }]}
              />

              <View style={styles.actionRow}>
                <Pressable
                  style={[styles.pdfButton, styles.actionButton, { backgroundColor: palette.primary }]}
                  onPress={() => void onExport(item)}>
                  <Text style={[styles.actionButtonText, { color: palette.primaryText }]}>PDF</Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.saveButton,
                    styles.actionButton,
                    { backgroundColor: palette.success },
                    (savingId === item.id || !canEditRdo) && styles.buttonDisabled,
                  ]}
                  onPress={() => void onSave(item)}
                  disabled={savingId === item.id || !canEditRdo}>
                  <Text style={[styles.actionButtonText, { color: palette.successText }]}>{savingId === item.id ? 'Salvando...' : 'Salvar'}</Text>
                </Pressable>
              </View>
            </View>
          )}
        />
      )}

      <Modal
        transparent
        visible={Boolean(diarioToDelete)}
        animationType="fade"
        onRequestClose={() => setDiarioToDelete(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { borderColor: palette.border, backgroundColor: palette.surface }]}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>Deseja deletar mesmo?</Text>
            <Text style={[styles.modalSubtitle, { color: palette.textMuted }]}>
              {diarioToDelete ? `RDO #${diarioToDelete.rdoNumero} será apagado permanentemente.` : ''}
            </Text>

            <View style={styles.modalActions}>
              <Pressable style={[styles.modalButton, styles.modalCancel, { borderColor: palette.border, backgroundColor: palette.background }]} onPress={() => setDiarioToDelete(null)}>
                <Text style={[styles.modalCancelText, { color: palette.text }]}>Não</Text>
              </Pressable>

              <Pressable
                style={[styles.modalButton, styles.modalDelete, { backgroundColor: palette.danger }, deletingId && styles.buttonDisabled]}
                onPress={() => void onConfirmDelete()}
                disabled={Boolean(deletingId)}>
                <Text style={[styles.modalDeleteText, { color: palette.dangerText }]}>{deletingId ? 'Apagando...' : 'Sim, apagar'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 56,
    backgroundColor: '#f8fafc',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 16,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
  },
  subtitle: {
    marginTop: 4,
    color: '#6b7280',
  },
  backButton: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
  },
  backButtonText: {
    fontWeight: '600',
    color: '#111827',
  },
  error: {
    marginBottom: 10,
    color: '#b91c1c',
    fontWeight: '600',
  },
  success: {
    marginBottom: 10,
    color: '#166534',
    fontWeight: '600',
  },
  warning: {
    marginBottom: 10,
    color: '#92400e',
    fontWeight: '600',
  },
  listContent: {
    paddingBottom: 24,
  },
  empty: {
    textAlign: 'center',
    color: '#6b7280',
    marginTop: 24,
  },
  card: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 14,
    backgroundColor: '#ffffff',
    padding: 14,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  cardMeta: {
    marginTop: 4,
    color: '#6b7280',
  },
  deleteIconButton: {
    width: 36,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#fecaca',
    backgroundColor: '#fef2f2',
  },
  pdfButton: {
    backgroundColor: '#1d4ed8',
  },
  fieldLabel: {
    marginBottom: 6,
    color: '#111827',
    fontWeight: '600',
  },
  textArea: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    textAlignVertical: 'top',
    color: '#111827',
    backgroundColor: '#fff',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  actionButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    minHeight: 44,
    paddingVertical: 12,
  },
  saveButton: {
    backgroundColor: '#065f46',
  },
  actionButtonText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#ffffff',
    padding: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  modalSubtitle: {
    marginTop: 8,
    color: '#4b5563',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  modalButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancel: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
  },
  modalDelete: {
    backgroundColor: '#b91c1c',
  },
  modalCancelText: {
    color: '#111827',
    fontWeight: '600',
  },
  modalDeleteText: {
    color: '#ffffff',
    fontWeight: '700',
  },
});
