import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

/**
 * Rascunho salvo no aparelho: queda de sinal ou app fechado não apagam o que foi digitado.
 * `inicial` é usado quando não há rascunho; fotos não entram aqui (grandes demais).
 */
export function useDraft<T extends object>(key: string | null, inicial: () => Promise<T> | T) {
  const [state, setState] = useState<{ key: string; draft: T } | null>(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;

    (async () => {
      const salvo = await AsyncStorage.getItem(key).catch(() => null);
      let draft: T | null = null;
      try {
        draft = salvo ? (JSON.parse(salvo) as T) : null;
      } catch {
        // rascunho corrompido: começa do zero
      }
      draft ??= await inicial();
      if (!cancelled) setState({ key, draft });
    })().catch(() => !cancelled && setFalhou(true));

    return () => {
      cancelled = true;
    };
    // `inicial` só importa quando a chave muda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (state) void AsyncStorage.setItem(state.key, JSON.stringify(state.draft)).catch(() => undefined);
  }, [state]);

  const update = useCallback((patch: Partial<T> | ((draft: T) => Partial<T>)) => {
    setState((current) => current && { ...current, draft: { ...current.draft, ...(typeof patch === 'function' ? patch(current.draft) : patch) } });
  }, []);

  const clear = useCallback(async () => {
    setState(null);
    if (key) await AsyncStorage.removeItem(key).catch(() => undefined);
  }, [key]);

  return { draft: state && state.key === key ? state.draft : null, falhou, update, clear };
}
