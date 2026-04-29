import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { getAppPalette } from '@/constants/app-palette';
import { useThemeMode } from '@/contexts/theme-context';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system/legacy';
import * as Location from 'expo-location';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useAuth } from '@/contexts/auth-context';
import { createDiarioObra } from '@/services/diarios-obras';
import {
  generateClimateSummaryForRdoWithGemini,
  generateRdoFromAudioWithGemini,
  generateRdoWithGemini,
  hasGeminiApiKey,
} from '@/services/gemini';
import { getObrasByUserEmail, type Obra } from '@/services/obras';
import {
  getApproximateCoordinatesByIp,
  getWeatherSummary,
  type WeatherSummary,
} from '@/services/weather';

function inferAudioMimeType(uri: string) {
  const normalized = uri.toLowerCase();
  if (normalized.endsWith('.m4a')) return 'audio/mp4';
  if (normalized.endsWith('.aac')) return 'audio/aac';
  if (normalized.endsWith('.wav')) return 'audio/wav';
  if (normalized.endsWith('.ogg')) return 'audio/ogg';
  if (normalized.endsWith('.webm')) return 'audio/webm';
  if (normalized.endsWith('.mp3')) return 'audio/mpeg';
  return 'audio/mp4';
}

const MIN_AUDIO_DURATION_MS = 2000;
const MIN_AUDIO_SIZE_BYTES = 12_000;

function formatTemp(value: number | null) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return '--°';
  }

  return `${Math.round(value)}°`;
}

function getWeatherIconName(code: number | null, isDay: boolean | null): keyof typeof Ionicons.glyphMap {
  if (code === null || code === undefined) {
    return isDay === false ? 'moon' : 'partly-sunny';
  }

  if (code === 0) {
    return isDay === false ? 'moon' : 'sunny';
  }

  if (code === 1 || code === 2) {
    return 'partly-sunny';
  }

  if (code === 3 || code === 45 || code === 48) {
    return 'cloud';
  }

  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return 'rainy';
  }


  if (code >= 95 && code <= 99) {
    return 'thunderstorm';
  }

  return 'cloud';
}

function getCityLabel(locationLabel: string | null | undefined) {
  if (!locationLabel) {
    return 'Localização atual';
  }

  return locationLabel
    .split(' - ')[0]
    .split(',')[0]
    .trim() || 'Localização atual';
}

export default function ObrasScreen() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { resolvedScheme } = useThemeMode();
  const geminiConfigured = hasGeminiApiKey();
  const [obras, setObras] = useState<Obra[]>([]);
  const [selectedObraId, setSelectedObraId] = useState<string | null>(null);
  const [fetching, setFetching] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [relatoDia, setRelatoDia] = useState('');
  const [rdoGerado, setRdoGerado] = useState('');
  const [efetivoEquipe, setEfetivoEquipe] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const [voiceProcessing, setVoiceProcessing] = useState(false);
  const palette = getAppPalette(resolvedScheme);
  const [showRdoEditor, setShowRdoEditor] = useState(false);
  const [weatherSummary, setWeatherSummary] = useState<WeatherSummary | null>(null);
  const [climaResumoRdo, setClimaResumoRdo] = useState<string | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const micPulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let animation: Animated.CompositeAnimation | null = null;

    if (recording && !voiceProcessing) {
      micPulse.setValue(0);
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(micPulse, {
            toValue: 1,
            duration: 700,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(micPulse, {
            toValue: 0,
            duration: 700,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      );
      animation.start();
    } else {
      micPulse.stopAnimation();
    }

    return () => {
      animation?.stop();
    };
  }, [micPulse, recording, voiceProcessing]);

  const micPulseScale = micPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.18],
  });

  const micPulseOpacity = micPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.08],
  });

  const loadObras = useCallback(
    async (isRefresh = false) => {
      if (!user?.email) {
        setFetching(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setFetching(true);
      }

      setError(null);
      try {
        const result = await getObrasByUserEmail(user.email);
        setObras(result);
        if (result.length > 0 && !selectedObraId) {
          setSelectedObraId(result[0].id);
        }
      } catch {
        setError('Não foi possível carregar as obras autorizadas.');
      } finally {
        setFetching(false);
        setRefreshing(false);
      }
    },
    [selectedObraId, user?.email],
  );

  const loadWeather = useCallback(async () => {
    if (!user?.email) {
      setWeatherLoading(false);
      return;
    }

    setWeatherLoading(true);
    setWeatherError(null);

    const enrichWeatherWithGemini = async (summary: WeatherSummary) => {
      if (!geminiConfigured) {
        setClimaResumoRdo(summary.summaryText);
        return;
      }

      const payload = {
        locationLabel: summary.locationLabel,
        updatedAt: summary.updatedAt,
        current: summary.current,
        periods: summary.periods,
        last12Hours: summary.last12Hours,
      };

      try {
        const climateText = await generateClimateSummaryForRdoWithGemini({
          weatherJson: JSON.stringify(payload, null, 2),
        });

        setClimaResumoRdo(climateText);
      } catch {
        setClimaResumoRdo(summary.summaryText);
      }
    };

    const loadByIpFallback = async (reasonMessage: string) => {
      const approx = await getApproximateCoordinatesByIp();
      const summary = await getWeatherSummary(approx.latitude, approx.longitude);
      setWeatherSummary(summary);
      setClimaResumoRdo(summary.summaryText);
      void enrichWeatherWithGemini(summary);
      setWeatherError(`${reasonMessage} Usando localização aproximada por IP (${approx.sourceLabel}).`);
    };

    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        await loadByIpFallback('Permissão de localização negada.');
        return;
      }

      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        await loadByIpFallback('Localização do dispositivo desativada.');
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const summary = await getWeatherSummary(position.coords.latitude, position.coords.longitude);
      setWeatherSummary(summary);
      setClimaResumoRdo(summary.summaryText);
      void enrichWeatherWithGemini(summary);
    } catch {
      try {
        await loadByIpFallback('Falha ao obter localização em tempo real.');
      } catch {
        setWeatherSummary(null);
        setWeatherError('Não foi possível obter o clima automático agora.');
      }
    } finally {
      setWeatherLoading(false);
    }
  }, [geminiConfigured, user?.email]);

  useEffect(() => {
    if (!loading) {
      void loadObras();
      void loadWeather();
    }
  }, [loadObras, loadWeather, loading]);

  useFocusEffect(
    useCallback(() => {
      if (!loading) {
        void loadObras(true);
      }

      return undefined;
    }, [loadObras, loading]),
  );

  useEffect(() => {
    return () => {
      const activeRecording = recordingRef.current;
      recordingRef.current = null;

      if (activeRecording) {
        void activeRecording.stopAndUnloadAsync().catch(() => undefined);
      }
    };
  }, []);

  if (loading) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator size="large" />
      </ThemedView>
    );
  }

  if (!user) {
    return <Redirect href="/login" />;
  }

  const selectedObra = obras.find((obra) => obra.id === selectedObraId) ?? null;
  const climaResumoBruto = weatherSummary?.summaryText ?? 'Clima automático não disponível no momento.';
  const climaResumoHumanizado = climaResumoRdo ?? climaResumoBruto;
  const climaResumo = climaResumoHumanizado;
  const periodTemperatures = weatherSummary?.periods
    .map((period) => period.temperatureC)
    .filter((value): value is number => typeof value === 'number' && !Number.isNaN(value));

  const minTemp = periodTemperatures && periodTemperatures.length > 0 ? Math.min(...periodTemperatures) : null;
  const maxTemp = periodTemperatures && periodTemperatures.length > 0 ? Math.max(...periodTemperatures) : null;

  const weatherDate = weatherSummary
    ? new Date(weatherSummary.updatedAt).toLocaleDateString('pt-BR', {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
      })
    : '';
  const weatherTitleText = getCityLabel(weatherSummary?.locationLabel);

  const onGenerateRdo = async () => {
    if (!geminiConfigured) {
      setError('Configure EXPO_PUBLIC_GEMINI_API_KEY no arquivo .env para usar a IA.');
      return;
    }

    if (!relatoDia.trim()) {
      setError('Digite o relato do dia antes de gerar o RDO.');
      return;
    }

    setGenerating(true);
    setError(null);
    setResultMessage(null);
    try {
      const generated = await generateRdoWithGemini({
        textoBruto: relatoDia.trim(),
        climaResumo,
        efetivoEquipe: efetivoEquipe.trim(),
      });
      setRdoGerado(generated);
      setShowRdoEditor(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (message.includes('404') || message.includes('Modelo')) {
        setError('Modelo Gemini não encontrado ou indisponível. O app tentou modelos alternativos.');
      } else {
        setError('Não foi possível gerar o RDO com IA. Verifique a chave do Gemini no ambiente.');
      }
    } finally {
      setGenerating(false);
    }
  };

  const onGeneratePlainRdo = async () => {
    if (!relatoDia.trim()) {
      setError('Digite o relato do dia antes de gerar o RDO.');
      return;
    }

    setError(null);
    setResultMessage(null);

    const generated = [
      `1. Identificação da Obra`,
      `Obra: ${selectedObra?.nome_obra ?? 'Obra selecionada'}`,
      `Data: ${new Date().toLocaleDateString('pt-BR')}`,
      '',
      `2. Atividades Realizadas`,
      relatoDia.trim(),
      '',
      `3. Clima`,
      climaResumo,
      '',
      `4. Efetivo/Equipe`,
      efetivoEquipe.trim() || 'Não informado.',
      '',
      `5. Observações`,
      'Sem observações adicionais no momento.',
      '',
      `6. Assinaturas`,
      'Engenheiro responsável: ____________________',
      'Gerente do contrato: ______________________',
      'Fiscalização do contrato: __________________',
    ].join('\n');

    setRdoGerado(generated);
    setShowRdoEditor(true);
  };

  const onSaveDiario = async () => {
    if (!selectedObra) {
      setError('Selecione uma obra para salvar o diário.');
      return;
    }

    if (!rdoGerado.trim()) {
      setError('Gere ou edite o texto do RDO antes de salvar.');
      return;
    }

    if (!user.email) {
      setError('Usuário sem e-mail válido para salvar diário.');
      return;
    }

    setSaving(true);
    setError(null);
    setResultMessage(null);
    try {
      const saved = await createDiarioObra({
        obraId: selectedObra.id,
        atividadesDia: rdoGerado.trim(),
        efetivoEquipe: efetivoEquipe.trim() || null,
        userEmail: user.email,
        userUid: user.uid,
        climaResumo,
        climaResumoBruto,
        climaResumoHumanizado,
        climaLocalizacao: weatherSummary?.locationLabel ?? null,
      });

      setRelatoDia('');
      setRdoGerado('');
      setEfetivoEquipe('');
      setShowRdoEditor(false);
      setResultMessage(`RDO #${saved.numeroRdo} salvo com sucesso.`);
      await loadObras();
    } catch {
      setError('Falha ao salvar o diário de obra.');
    } finally {
      setSaving(false);
    }
  };

  const onStartRecording = async () => {
    setError(null);
    setResultMessage(null);

    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        setError('Permissão de microfone negada. Habilite para gravar o relato.');
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const created = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      recordingRef.current = created.recording;
      setRecording(created.recording);
      setShowRdoEditor(false);
    } catch {
      setError('Não foi possível iniciar a gravação de áudio.');
    }
  };

  const onStopRecordingAndGenerate = async () => {
    if (!recording) {
      setError('Nenhuma gravação ativa no momento.');
      return;
    }

    if (!geminiConfigured) {
      setError('Configure EXPO_PUBLIC_GEMINI_API_KEY no arquivo .env para transcrever o áudio com IA.');
      setVoiceProcessing(false);
      return;
    }

    setVoiceProcessing(true);
    setError(null);
    setResultMessage(null);

    try {
      const activeRecording = recording;
      recordingRef.current = null;
      setRecording(null);

      const status = await activeRecording.getStatusAsync();
      if (
        'durationMillis' in status &&
        typeof status.durationMillis === 'number' &&
        status.durationMillis < MIN_AUDIO_DURATION_MS
      ) {
        await activeRecording.stopAndUnloadAsync().catch(() => undefined);
        setError('A gravação ficou curta demais. Fale por pelo menos 2 segundos com conteúdo técnico.');
        return;
      }

      await activeRecording.stopAndUnloadAsync();
      const uri = activeRecording.getURI();

      if (!uri) {
        throw new Error('Áudio não encontrado.');
      }

      const fileInfo = await FileSystem.getInfoAsync(uri);
      if (!fileInfo.exists || !fileInfo.size || fileInfo.size < MIN_AUDIO_SIZE_BYTES) {
        setError('A gravação não gerou áudio útil. Grave com mais tempo e fale com clareza.');
        return;
      }

      const audioBase64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const generated = await generateRdoFromAudioWithGemini({
        audioBase64,
        mimeType: inferAudioMimeType(uri),
        climaResumo,
      });

      setRdoGerado(generated);
      setShowRdoEditor(true);
    } catch {
      setError('Falha ao processar áudio com IA. Tente novamente ou use o relato em texto.');
    } finally {
      setVoiceProcessing(false);
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => undefined);
    }
  };

  return (
    <ThemedView style={[styles.container, { backgroundColor: palette.background }]}> 
      <ThemedText type="title" style={[styles.title, { color: palette.text }]}>PROJETO RDO INTELIGENTE</ThemedText>
      <ThemedText type="subtitle" style={[styles.subtitle, { color: palette.textMuted }]}>MVP Funcional v1</ThemedText>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {fetching ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
        </View>
      ) : (
        <FlatList
          data={obras}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadObras(true)} />}
          ListEmptyComponent={<Text style={styles.empty}>Nenhuma obra vinculada ao seu e-mail.</Text>}
          ListFooterComponent={
            <View style={styles.footerStack}>
              <View style={styles.weatherPanel}>
                <View style={styles.weatherHeader}>
                  <Text style={styles.weatherTitle}>{weatherTitleText}</Text>
                  <Pressable
                    onPress={() => void loadWeather()}
                    disabled={weatherLoading}
                    style={[styles.weatherRefreshButton, weatherLoading && styles.buttonDisabled]}>
                    <Text style={styles.weatherRefreshText}>{weatherLoading ? 'Atualizando...' : 'Atualizar'}</Text>
                  </Pressable>
                </View>

                {weatherError ? <Text style={styles.warning}>{weatherError}</Text> : null}

                {weatherSummary ? (
                  <View style={styles.weatherContentRow}>
                    <View style={styles.weatherContentLeft}>
                      <Text style={styles.weatherTempMain}>{formatTemp(weatherSummary.current.temperatureC)}</Text>
                      <Text style={styles.weatherDetailLine}>
                        {formatTemp(maxTemp)} / {formatTemp(minTemp)}
                      </Text>
                      <Text style={styles.weatherDateTime}>{weatherDate}</Text>
                    </View>

                    <Ionicons
                      name={getWeatherIconName(
                        weatherSummary.current.weatherCode,
                        weatherSummary.current.isDay,
                      )}
                      size={52}
                      color="#ffffff"
                      style={styles.weatherIcon}
                    />
                  </View>
                ) : weatherLoading ? (
                  <View style={styles.weatherLoadingRow}>
                    <ActivityIndicator size="small" />
                    <Text style={styles.weatherLoadingText}>Buscando localização e previsão...</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.rdoPanel}>
                <Text style={styles.rdoTitle}>Registro diário</Text>
                <ThemedText style={styles.rdoSubtitle}>
                  {selectedObra ? `Obra selecionada: ${selectedObra.nome_obra}` : 'Selecione uma obra acima'}
                </ThemedText>

                <ThemedText style={styles.fieldLabel}>Relato do dia (texto ou transcrição)</ThemedText>
                {!geminiConfigured ? (
                  <ThemedText style={[styles.warning, { color: palette.warningText, backgroundColor: palette.warning }]}>
                    IA desativada: adicione EXPO_PUBLIC_GEMINI_API_KEY no .env para gerar RDO por voz/texto.
                  </ThemedText>
                ) : null}
                <View style={styles.textAreaWrapper}>
                  <TextInput
                    value={relatoDia}
                    onChangeText={setRelatoDia}
                    multiline
                    placeholder="Ex.: Equipe iniciou concretagem da laje às 08:00..."
                    placeholderTextColor={palette.textMuted}
                    style={[styles.textArea, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface }]}
                  />

                  <Pressable
                    onPress={() => void (recording ? onStopRecordingAndGenerate() : onStartRecording())}
                    disabled={!geminiConfigured || voiceProcessing || generating}
                    style={[
                      styles.micButton,
                      (!geminiConfigured || voiceProcessing || generating) && styles.buttonDisabled,
                    ]}>
                    {recording ? (
                      <Animated.View
                        style={[
                          styles.micPulseRing,
                          {
                            opacity: micPulseOpacity,
                            transform: [{ scale: micPulseScale }],
                          },
                        ]}
                      />
                    ) : null}
                    <Ionicons name="mic" size={20} color={recording ? palette.danger : palette.textMuted} />
                  </Pressable>
                </View>

                <ThemedText style={styles.fieldLabel}>Efetivo/Equipe</ThemedText>
                <TextInput
                  value={efetivoEquipe}
                  onChangeText={setEfetivoEquipe}
                  multiline
                  placeholder="Ex.: 1 engenheiro, 1 mestre, 4 pedreiros e 2 serventes..."
                  placeholderTextColor={palette.textMuted}
                  style={[styles.textArea, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface }]}
                />

                <View style={styles.rdoActionsRow}>
                  <Pressable
                    style={[styles.actionButton, styles.generateButton, generating && styles.buttonDisabled]}
                    onPress={() => void onGeneratePlainRdo()}
                    disabled={generating}>
                    <ThemedText style={styles.actionButtonText}>{generating ? 'Gerando...' : 'Gerar RDO'}</ThemedText>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.actionButton,
                      styles.aiGenerateButton,
                      (!geminiConfigured || generating) && styles.buttonDisabled,
                    ]}
                    onPress={() => void onGenerateRdo()}
                    disabled={!geminiConfigured || generating}>
                    <ThemedText style={styles.actionButtonText}>
                      {generating ? 'Gerando IA...' : 'Gerar RDO com IA'}
                    </ThemedText>
                  </Pressable>
                </View>

                {showRdoEditor ? (
                  <>
                    <ThemedText style={styles.fieldLabel}>RDO técnico (editável)</ThemedText>
                    <TextInput value={rdoGerado} onChangeText={setRdoGerado} multiline style={[styles.textArea, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface }]} />

                    <Pressable
                      style={[styles.actionButton, styles.saveButton, saving && styles.buttonDisabled]}
                      onPress={() => void onSaveDiario()}
                      disabled={saving}>
                      <ThemedText style={styles.actionButtonText}>{saving ? 'Salvando...' : 'Salvar diário'}</ThemedText>
                    </Pressable>
                  </>
                ) : null}

                {resultMessage ? <ThemedText style={[styles.success, { color: palette.success }]}>{resultMessage}</ThemedText> : null}
              </View>
            </View>
          }
          renderItem={({ item }) => {
            const selected = selectedObraId === item.id;
            return (
              <Pressable
                style={[styles.card, selected && styles.cardSelected]}
                onPress={() => {
                  setSelectedObraId(item.id);
                  router.push(`/obra/${item.id}`);
                }}>
                <ThemedText style={styles.cardTitle}>Histórico do diário de obra</ThemedText>
              </Pressable>
            );
          }}
        />
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 56,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
  },
  subtitle: {
    marginTop: 6,
    marginBottom: 16,
    color: '#374151',
  },
  listContent: {
    paddingBottom: 24,
  },
  footerStack: {
    gap: 12,
  },
  card: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#ffffff',
    marginBottom: 12,
  },
  cardSelected: {
    borderWidth: 2,
    borderColor: '#2563eb',
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#111827',
  },
  cardMeta: {
    marginTop: 4,
    color: '#4b5563',
  },
  empty: {
    textAlign: 'center',
    marginTop: 28,
    color: '#6b7280',
  },
  error: {
    marginBottom: 12,
    color: '#b91c1c',
  },
  weatherPanel: {
    borderWidth: 1,
    borderColor: '#9db3ea',
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#7f95d8',
  },
  weatherHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  weatherTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
  },
  weatherRefreshButton: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  weatherRefreshText: {
    fontWeight: '600',
    color: '#ffffff',
  },
  weatherContentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  weatherContentLeft: {
    flex: 1,
    minWidth: 0,
  },
  weatherTempMain: {
    fontSize: 52,
    lineHeight: 56,
    fontWeight: '300',
    color: '#ffffff',
  },
  weatherDetailLine: {
    color: '#e0e7ff',
    fontWeight: '600',
    marginBottom: 4,
  },
  weatherDateTime: {
    color: '#e0e7ff',
    fontWeight: '600',
  },
  weatherIcon: {
    marginTop: 4,
  },
  weatherLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  weatherLoadingText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  rdoPanel: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#ffffff',
  },
  rdoTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  rdoSubtitle: {
    marginTop: 4,
    marginBottom: 12,
    color: '#4b5563',
  },
  fieldLabel: {
    marginBottom: 6,
    color: '#111827',
    fontWeight: '600',
  },
  textArea: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    paddingRight: 46,
    paddingBottom: 42,
    marginBottom: 12,
    textAlignVertical: 'top',
    color: '#111827',
    backgroundColor: '#fff',
  },
  textAreaWrapper: {
    position: 'relative',
  },
  micButton: {
    position: 'absolute',
    right: 10,
    bottom: 22,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  micPulseRing: {
    position: 'absolute',
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.38)',
  },
  rdoActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  generateButton: {
    backgroundColor: '#1d4ed8',
  },
  aiGenerateButton: {
    backgroundColor: '#7c3aed',
  },
  saveButton: {
    backgroundColor: '#065f46',
  },
  actionButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  success: {
    color: '#166534',
    fontWeight: '600',
  },
  info: {
    color: '#4338ca',
    marginBottom: 10,
    fontWeight: '600',
  },
  warning: {
    color: '#fef3c7',
    marginBottom: 10,
    fontWeight: '600',
  },
});
