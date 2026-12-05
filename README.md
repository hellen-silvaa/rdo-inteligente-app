# RDO Inteligente

Diário de obra (RDO) por texto ou voz, com IA rodando no próprio computador.

## Rodar tudo localmente (sem custo e sem Firebase real)

Pré-requisitos: Node 20+, Java 21 (emuladores) e [Ollama](https://ollama.com).

```bash
npm install
npm install --prefix server
ollama pull qwen2.5:7b
npm run local
```

Abra http://localhost:8081. As contas de demonstração estão em `scripts/seed.mjs`.

## Como o RDO funciona

- Etapas: dia e clima, equipe e máquinas, serviços, eventos e materiais, fotos e revisão.
- Engenheiro ou Gerente edita; Gerente ou Fiscal aprova ou devolve com motivo.
- RDO aprovado não muda nem é apagado. Excluir um RDO não renumera os outros.
- Fotos são reduzidas e guardadas no Firestore (sem Firebase Storage).
- Avaliação, preços sugeridos e limites: `docs/AVALIACAO_E_PRECOS.md`.

## Assistente (chat)

Botão laranja na tela do RDO: a pessoa escreve ou grava, o Qwen preenche os campos e o app diz o que falta. Nada é salvo sem revisão.

## IA local

| Função | Modelo | Origem |
| --- | --- | --- |
| Redação do RDO | Qwen 2.5 7B (via Ollama) | Alibaba, China |
| Voz para texto | Whisper large-v3-turbo (cai para o small se não estiver baixado) | OpenAI (não é chinês), roda offline |

Na primeira transcrição o Whisper small é baixado. O large-v3-turbo (cerca de 620 MB: `encoder_model_q4` e `decoder_model_merged_q4f16`) precisa ser colocado no cache do transformers.js. Em CPU, cada resposta leva de segundos a minutos.
Para um PC mais fraco: `ollama pull qwen2.5:3b` e `AI_MODEL=qwen2.5:3b`.

O servidor (`server/ai-server.mjs`) só aceita conexões do próprio computador. Para usar pelo celular
na mesma rede, defina `AI_HOST=0.0.0.0`, `FIREBASE_API_KEY` (login obrigatório) e
`EXPO_PUBLIC_AI_URL=http://IP_DO_PC:8787`. O tráfego é HTTP sem criptografia, e builds de release do
Android bloqueiam HTTP; para produção use HTTPS.

## Testes

```bash
npm run typecheck
npm run lint
npm test        # regras + 100 cenários no emulador (pare o npm run local antes)
```

## Publicar com o Firebase real (leia antes)

As regras em `firestore.rules` substituem as atuais. Antes de publicar, confira nos dados existentes:

- cada perfil fica em `usuarios/{uid}` com o campo `cargo`;
- os e-mails em `equipe_autorizada` estão em minúsculas;
- todos os usuários verificaram o e-mail;
- o cargo `Adm` é atribuído manualmente no console.

```bash
npx firebase deploy --only firestore:rules
npm run deploy:web
```

## Variáveis de ambiente (obrigatório para APK/AAB)

Este app **quebra na abertura** se as variáveis do Firebase não estiverem presentes no build.

1. Crie o arquivo local a partir do exemplo:

   ```bash
   cp .env.example .env
   ```

2. Preencha no `.env`:

   - `EXPO_PUBLIC_FIREBASE_API_KEY`
   - `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
   - `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `EXPO_PUBLIC_FIREBASE_APP_ID`

3. Configure as mesmas variáveis no EAS (Dashboard ou CLI) para o ambiente usado no build (`preview`/`production`). Exemplo via CLI:

   ```bash
   eas env:create --name EXPO_PUBLIC_FIREBASE_API_KEY --value "SEU_VALOR" --environment production
   eas env:create --name EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN --value "SEU_VALOR" --environment production
   eas env:create --name EXPO_PUBLIC_FIREBASE_PROJECT_ID --value "SEU_VALOR" --environment production
   eas env:create --name EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET --value "SEU_VALOR" --environment production
   eas env:create --name EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID --value "SEU_VALOR" --environment production
   eas env:create --name EXPO_PUBLIC_FIREBASE_APP_ID --value "SEU_VALOR" --environment production
   ```

4. Gere novo build depois de salvar as variáveis:

   ```bash
   eas build -p android --profile production
   ```
