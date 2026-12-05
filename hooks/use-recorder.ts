import { Audio } from 'expo-av';
import { useEffect, useRef, useState } from 'react';

import { recordingToBase64 } from '@/services/audio';

const MIN_DURATION_MS = 2000;

export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const ref = useRef<Audio.Recording | null>(null);
  const starting = useRef(false);

  useEffect(
    () => () => {
      void ref.current?.stopAndUnloadAsync().catch(() => undefined);
      ref.current = null;
    },
    [],
  );

  const start = async () => {
    if (starting.current || ref.current) return; // evita duas gravações com toque duplo
    starting.current = true;
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        throw new Error('Permissão de microfone negada. Habilite para gravar o relato.');
      }

      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const created = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      ref.current = created.recording;
      setRecording(true);
    } finally {
      starting.current = false;
    }
  };

  /** Encerra a gravação e devolve o áudio em base64. */
  const stop = async () => {
    const active = ref.current;
    if (!active) throw new Error('Nenhuma gravação ativa.');
    ref.current = null;
    setRecording(false);

    try {
      const status = await active.getStatusAsync();
      await active.stopAndUnloadAsync();
      if (status.durationMillis < MIN_DURATION_MS) {
        throw new Error('Gravação curta demais. Fale por pelo menos 2 segundos.');
      }

      const uri = active.getURI();
      if (!uri) throw new Error('Áudio não encontrado.');
      return await recordingToBase64(uri);
    } finally {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => undefined);
    }
  };

  return { recording, start, stop };
}
