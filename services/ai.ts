import { auth } from '@/services/firebase';
import { fetchWithRetry } from '@/services/http';

// Servidor de IA local (pasta server/). Nenhuma chave de IA vai para o aplicativo.
const AI_URL = (process.env.EXPO_PUBLIC_AI_URL ?? 'http://127.0.0.1:8787').replace(/\/$/, '');

export async function checkAiHealth() {
  try {
    const response = await fetchWithRetry(`${AI_URL}/health`, { timeoutMs: 4000, retries: 0 });
    // A transcrição de voz (Whisper) não depende do modelo de texto (Qwen).
    const data = (await response.json()) as { ok?: boolean; voz?: boolean };
    return { texto: Boolean(data.ok), voz: Boolean(data.voz) };
  } catch {
    return { texto: false, voz: false };
  }
}

async function post(path: string, body: unknown): Promise<{ texto?: string; dados?: unknown }> {
  const token = await auth.currentUser?.getIdToken();
  let response: Response;

  try {
    response = await fetchWithRetry(`${AI_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
      timeoutMs: 300_000,
      retries: 0,
    });
  } catch {
    throw new Error('Não foi possível falar com a IA local. Verifique se ela está ligada.');
  }

  const data = (await response.json().catch(() => ({}))) as { texto?: string; dados?: unknown; erro?: string };
  if (!response.ok || (!data.texto && !data.dados)) {
    throw new Error(data.erro ?? 'A IA local não respondeu.');
  }

  return data;
}

export async function generateRdoText(relato: string) {
  return (await post('/generate', { relato })).texto ?? '';
}

export async function transcribeAudio(audioBase64: string) {
  return (await post('/transcribe', { audioBase64 })).texto ?? '';
}

export async function chatRdo(mensagem: string, historico: { autor: 'voce' | 'bot'; texto: string }[]) {
  return (await post('/chat', { mensagem, historico })).dados;
}
