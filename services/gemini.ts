type GenerateRdoInput = {
  textoBruto: string;
  climaResumo?: string;
  efetivoEquipe?: string;
};

type GenerateRdoFromAudioInput = {
  audioBase64: string;
  mimeType: string;
  climaResumo?: string;
};

type GenerateClimateSummaryInput = {
  weatherJson: string;
};

const SYSTEM_PROMPT =
  'Aja como um Engenheiro Civil sênior. Produza sempre um RDO técnico com as seções fixas: 1. Identificação da Obra, 2. Data do Relato, 3. Atividades Realizadas, 4. Clima (manhã, tarde e noite), 5. Efetivo/Equipe, 6. Observações, 7. Assinaturas. Use terminologia técnica normativa, linguagem objetiva e não invente dados.';

const DEFAULT_GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];

function getGeminiApiKey() {
  const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Defina EXPO_PUBLIC_GEMINI_API_KEY no ambiente.');
  }
  return apiKey;
}

export function hasGeminiApiKey() {
  return Boolean(process.env.EXPO_PUBLIC_GEMINI_API_KEY?.trim());
}

function getGeminiModels() {
  const configuredModel = process.env.EXPO_PUBLIC_GEMINI_MODEL?.trim();
  return configuredModel ? [configuredModel, ...DEFAULT_GEMINI_MODELS.filter((model) => model !== configuredModel)] : DEFAULT_GEMINI_MODELS;
}

async function generateContentWithModels(requestBody: unknown, apiKey: string) {
  let lastError: string | null = null;

  for (const model of getGeminiModels()) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody),
        },
      );

      if (response.ok) {
        return response;
      }

      const details = await response.text();
      lastError = `Modelo ${model} retornou ${response.status}: ${details}`;
    } catch (error) {
      lastError = error instanceof Error ? `Modelo ${model} falhou: ${error.message}` : `Modelo ${model} falhou.`;
    }
  }

  throw new Error(lastError ?? 'Nenhum modelo Gemini respondeu com sucesso.');
}

export async function generateRdoWithGemini(input: GenerateRdoInput): Promise<string> {
  const apiKey = getGeminiApiKey();
  const contextoClima = input.climaResumo
    ? `\n\nContexto climático e geográfico automático:\n${input.climaResumo}`
    : '';
  const contextoEfetivo = input.efetivoEquipe
    ? `\n\nContexto de efetivo/equipe informado pelo usuário:\n${input.efetivoEquipe}`
    : '';
  const response = await generateContentWithModels(
    {
      systemInstruction: {
        role: 'system',
        parts: [{ text: SYSTEM_PROMPT }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: `${input.textoBruto}${contextoClima}${contextoEfetivo}` }],
        },
      ],
    },
    apiKey,
  );

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
  if (!text.trim()) {
    throw new Error('Gemini retornou resposta vazia.');
  }

  return text.trim();
}

export async function generateRdoFromAudioWithGemini(
  input: GenerateRdoFromAudioInput,
): Promise<string> {
  const apiKey = getGeminiApiKey();
  const contextoClima = input.climaResumo
    ? `\n\nContexto climático e geográfico automático:\n${input.climaResumo}`
    : '';
  const response = await generateContentWithModels(
    {
      systemInstruction: {
        role: 'system',
        parts: [{ text: SYSTEM_PROMPT }],
      },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Transcreva e estruture este áudio no formato técnico de RDO.${contextoClima}`,
            },
            {
              inlineData: {
                mimeType: input.mimeType,
                data: input.audioBase64,
              },
            },
          ],
        },
      ],
    },
    apiKey,
  );

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
  if (!text.trim()) {
    throw new Error('Gemini retornou resposta vazia para o áudio.');
  }

  return text.trim();
}

export async function generateClimateSummaryForRdoWithGemini(
  input: GenerateClimateSummaryInput,
): Promise<string> {
  const apiKey = getGeminiApiKey();
  const response = await generateContentWithModels(
    {
      systemInstruction: {
        role: 'system',
        parts: [
          {
            text:
              'Você é engenheiro civil sênior. Gere apenas a seção de clima para RDO com linguagem técnica, objetiva e factual. Não invente dados, não use saudação e não repita JSON bruto.',
          },
        ],
      },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text:
                `Com base neste JSON climático (histórico últimas 12h + condição atual + períodos), gere um resumo de clima para RDO em português, com foco nas condições da manhã, tarde e noite, em 3 a 5 linhas. Não invente dados e use linguagem técnica objetiva:\n\n${input.weatherJson}`,
            },
          ],
        },
      ],
    },
    apiKey,
  );

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
  if (!text.trim()) {
    throw new Error('Gemini retornou resumo climático vazio.');
  }

  return text.trim();
}
