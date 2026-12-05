import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';

import { getApproximateCoordinatesByIp, getWeatherSummary, type WeatherSummary } from '@/services/weather';

export type Origem = { tipo: 'gps'; precisaoM: number | null } | { tipo: 'ip' } | null;

function withTimeout<T>(promise: Promise<T>, ms: number) {
  return Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);
}

/**
 * Prioriza a localização atual do aparelho. Se a pessoa demorar a responder ao pedido de permissão,
 * mostra uma prévia aproximada e troca pelo GPS assim que ele chegar.
 */
export function useWeather() {
  const [summary, setSummary] = useState<WeatherSummary | null>(null);
  const [origem, setOrigem] = useState<Origem>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const run = useRef(0);

  const reload = useCallback(async () => {
    const id = (run.current += 1);
    const vigente = () => run.current === id;
    let temGps = false;
    setLoading(true);
    setNotice(null);

    const aproximado = async (motivo: string) => {
      try {
        const approx = await getApproximateCoordinatesByIp();
        const result = await getWeatherSummary(approx.latitude, approx.longitude);
        if (!vigente() || temGps) return;
        setSummary(result);
        setOrigem({ tipo: 'ip' });
        setNotice(motivo);
      } catch {
        if (vigente() && !temGps) setNotice('Sem conexão para o clima. O RDO pode ser salvo mesmo assim.');
      }
    };

    const previa = setTimeout(() => void aproximado('Aguardando a localização do aparelho...'), 5000);

    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw new Error('denied');

      const position = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), 20_000);
      temGps = true;
      clearTimeout(previa);
      const result = await getWeatherSummary(position.coords.latitude, position.coords.longitude);
      if (!vigente()) return;
      setSummary(result);
      setOrigem({ tipo: 'gps', precisaoM: position.coords.accuracy });
      setNotice(null);
    } catch (error) {
      clearTimeout(previa);
      temGps = false;
      await aproximado(
        error instanceof Error && error.message === 'denied'
          ? 'Localização bloqueada. Libere nas permissões do aparelho ou navegador para usar o local exato.'
          : 'Não foi possível usar o GPS agora.',
      );
    } finally {
      if (vigente()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { summary, origem, loading, notice, reload };
}
