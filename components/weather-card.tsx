import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DISPLAY } from '@/components/ui/kit';
import type { useWeather } from '@/hooks/use-weather';

type Icone = keyof typeof Ionicons.glyphMap;

function icone(condicao: string, noite: boolean): Icone {
  if (condicao.includes('trovoada')) return 'thunderstorm';
  if (condicao.includes('chuv') || condicao.includes('pancada')) return 'rainy';
  if (condicao.includes('limpo')) return noite ? 'moon' : 'sunny';
  if (condicao.includes('parcialmente')) return noite ? 'cloudy-night' : 'partly-sunny';
  return 'cloud';
}

// O fundo acompanha o céu.
function ceu(condicao: string, noite: boolean): [string, string] {
  if (condicao.includes('trovoada')) return ['#1d2130', '#3a3f55'];
  if (condicao.includes('chuv') || condicao.includes('pancada')) return ['#27394a', '#506577'];
  if (noite) return ['#070c1f', '#1b2a52'];
  if (condicao.includes('limpo') || condicao.includes('parcialmente')) return ['#0b4f9c', '#2f7fca'];
  return ['#455361', '#6b7a87'];
}

function Chuva() {
  const [queda] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(Animated.timing(queda, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [queda]);

  const translateY = queda.interpolate({ inputRange: [0, 1], outputRange: [-40, 40] });

  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
      {Array.from({ length: 24 }, (_, i) => (
        <Animated.View key={i} style={[styles.gota, { left: `${(i * 37) % 100}%`, top: (i * 53) % 220, transform: [{ translateY }, { rotate: '12deg' }] }]} />
      ))}
    </View>
  );
}

const grau = (value: number | null) => (value === null ? '--' : `${Math.round(value)}°`);
const numero = (value: number | null, unidade: string) => (value === null ? '--' : `${Math.round(value * 10) / 10}${unidade}`);

export function WeatherCard({ weather }: { weather: ReturnType<typeof useWeather> }) {
  const { summary, origem, loading, notice, reload } = weather;
  const noite = summary?.current.isDay === false;
  const condicao = summary?.current.condition ?? '';
  const [de, ate] = ceu(condicao, noite);
  const chovendo = condicao.includes('chuv') || condicao.includes('pancada') || condicao.includes('trovoada');

  return (
    <View style={[styles.card, { backgroundColor: de, experimental_backgroundImage: `linear-gradient(160deg, ${de}, ${ate})` }]}>
      {chovendo ? <Chuva /> : null}
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text style={styles.local} numberOfLines={2}>
            {summary ? summary.locationLabel.split(' - ')[0] : loading ? 'Localizando...' : 'Clima indisponível'}
          </Text>
          {origem ? (
            <View style={styles.badge}>
              <Ionicons name={origem.tipo === 'gps' ? 'navigate' : 'globe-outline'} size={12} color="#fff" />
              <Text style={styles.badgeText}>
                {origem.tipo === 'gps' ? `Local atual${origem.precisaoM ? ` · ±${Math.round(origem.precisaoM)} m` : ''}` : 'Aproximado (internet)'}
              </Text>
            </View>
          ) : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Atualizar localização e clima" onPress={() => void reload()} disabled={loading} style={styles.refresh}>
          {loading ? <ActivityIndicator color="#fff" /> : <Ionicons name="locate" size={20} color="#fff" />}
        </Pressable>
      </View>

      {summary ? (
        <>
          <View style={styles.row}>
            <Text style={styles.temp}>{grau(summary.current.temperatureC)}</Text>
            <View style={styles.flex}>
              <Text style={styles.condicao}>{condicao}</Text>
              <Text style={styles.texto}>Sensação {grau(summary.current.feelsLikeC)}</Text>
            </View>
            <Ionicons name={icone(condicao, noite)} size={64} color="#fff" />
          </View>

          <View style={styles.metricas}>
            {(
              [
                ['water-outline', numero(summary.current.humidity, '%'), 'Umidade'],
                ['rainy-outline', numero(summary.current.rainMm, ' mm'), 'Chuva agora'],
                ['flag-outline', numero(summary.current.windSpeedKmh, ' km/h'), 'Vento'],
              ] as [Icone, string, string][]
            ).map(([nome, valor, rotulo]) => (
              <View key={rotulo} style={styles.metrica}>
                <Ionicons name={nome} size={16} color="#fff" />
                <Text style={styles.metricaValor}>{valor}</Text>
                <Text style={styles.metricaRotulo}>{rotulo}</Text>
              </View>
            ))}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horas}>
            {summary.nextHours.map((hora, i) => {
              const h = Number(hora.timeIso.slice(11, 13));
              return (
                <View key={hora.timeIso} style={styles.hora}>
                  <Text style={styles.texto}>{i === 0 ? 'Agora' : `${h}h`}</Text>
                  <Ionicons name={icone(hora.condition, h >= 19 || h < 6)} size={22} color="#fff" />
                  <Text style={styles.horaTemp}>{grau(hora.temperatureC)}</Text>
                  <Text style={styles.horaChuva}>{hora.precipitationProbability ?? 0}%</Text>
                </View>
              );
            })}
          </ScrollView>
        </>
      ) : null}
      {notice ? <Text style={styles.texto}>{notice}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 8, padding: 18, gap: 14, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1, gap: 4 },
  local: { color: '#fff', fontSize: 24, fontFamily: DISPLAY, textTransform: 'uppercase' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  refresh: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)' },
  temp: { color: '#fff', fontSize: 84, lineHeight: 88, fontFamily: DISPLAY },
  condicao: { color: '#fff', fontSize: 17, fontWeight: '800', textTransform: 'capitalize' },
  texto: { color: '#eef4fa', fontSize: 12, fontWeight: '600' },
  metricas: { flexDirection: 'row', gap: 8 },
  metrica: { flex: 1, backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 6, padding: 10, gap: 2 },
  metricaValor: { color: '#fff', fontSize: 15, fontWeight: '800' },
  metricaRotulo: { color: '#dce6ef', fontSize: 10, textTransform: 'uppercase' },
  horas: { gap: 6 },
  hora: { alignItems: 'center', gap: 4, minWidth: 54, paddingVertical: 8, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.18)' },
  horaTemp: { color: '#fff', fontSize: 15, fontWeight: '800' },
  horaChuva: { color: '#cfe6ff', fontSize: 11 },
  gota: { position: 'absolute', width: 1.5, height: 14, backgroundColor: 'rgba(255,255,255,0.35)' },
});
