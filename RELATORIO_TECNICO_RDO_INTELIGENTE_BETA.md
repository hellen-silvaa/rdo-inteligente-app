# RELATÓRIO TÉCNICO: PROJETO RDO INTELIGENTE (BETA)

## 1. Objetivo do Projeto
Desenvolver uma ferramenta mobile e web para otimizar a criação de Relatórios Diários de Obra (RDO) por meio de inteligência artificial generativa, permitindo que o engenheiro de campo registre atividades por voz e receba um texto técnico estruturado, revisável e armazenado automaticamente.

## 2. Stack Tecnológica
- Interface (Frontend): React Native com Expo (Android/iOS/Web) e TypeScript.
- Backend e Banco de Dados: Firebase (Cloud Firestore).
- Autenticação: Firebase Authentication (E-mail/Senha).
- Inteligência Artificial: Google Gemini API (transcrição e estruturação técnica do RDO).
- Serviços complementares:
  - Previsão do tempo: OpenWeatherMap API (ou WeatherAPI, conforme disponibilidade/licença).
  - Armazenamento de áudio (opcional): Firebase Storage.
  - Funções de integração (recomendado): Firebase Cloud Functions.

## 3. Arquitetura do Banco de Dados (Firestore)
A estrutura segue rigorosamente as quatro coleções principais definidas para o MVP.

### 3.1 Coleção: obras
Campos:
- nome_obra: String.
- equipe_autorizada: List<String> (array de e-mails ou IDs de usuário).
- ultimo_rdo_numero: Integer (contador sequencial).

### 3.2 Coleção: diarios_obras
Campos:
- data_registro: DateTime (timestamp de criação).
- atividades_dia: String (texto estruturado pela IA).
- obra_ref: Document Reference (vínculo com a coleção obras).

Campos recomendados para atender ao fluxo funcional descrito:
- usuario_ref: Document Reference (autor do envio).
- transcricao_original: String (texto bruto da fala).
- clima_resumo: Map (manhã, tarde, noite).
- status_revisao: String (rascunho, revisado, aprovado).
- rdo_numero: Integer (número sequencial por obra).
- assinaturas: Map (engenheiro, gerente_contrato, fiscalizacao).

### 3.3 Coleção: usuarios
Campos:
- nome: String.
- cargo: String.
- crea: String (opcional).

Campo recomendado para integração de login:
- email: String (chave de vínculo com autenticação e autorização por equipe).

## 4. Fluxo de Funcionamento (Sequencial)

### Passo 1: Autenticação e Seleção
- O usuário realiza login por e-mail/senha.
- O sistema lista somente as obras em que o e-mail do usuário consta em equipe_autorizada.
- O usuário inicia o relato por voz por meio de botão de gravação.
- O áudio é transcrito para texto com marcação temporal por ordem de gravação.
- Uma obra pode receber múltiplos relatos no mesmo dia por usuários diferentes.
- Os relatos são organizados em ordem cronológica para revisão/edição por engenheiro e gerente do contrato.
- O sistema consulta API de clima e preenche automaticamente condição resumida para manhã, tarde e noite.
- O documento final exibe campos de assinatura para engenheiro, gerente do contrato e fiscalização do contrato.

### Passo 2: Processamento por IA (Gemini)
O áudio e/ou transcrição são enviados para a Gemini API com o prompt de sistema:

"Aja como um Engenheiro Civil sênior. Transcreva o áudio e organize-o em um RDO técnico estruturado em: 1. Atividades Realizadas, 2. Clima e 3. Efetivo/Equipe. Use terminologia técnica normativa."

Resultado esperado:
- Texto técnico padronizado do RDO.
- Estrutura consistente para revisão humana.

### Passo 3: Persistência e Feedback
- O retorno do Gemini é exibido para revisão na tela.
- Após confirmação, o sistema cria documento em diarios_obras.
- Em transação atômica, incrementa o campo ultimo_rdo_numero na obra correspondente (+1).
- O número sequencial do RDO (rdo_numero) é gravado no documento final.

## 5. Regras Técnicas e Não Funcionais (MVP)
- Segurança:
  - Controle de acesso por usuário autenticado.
  - Leitura/escrita restrita às obras onde o usuário pertence à equipe_autorizada.
  - Regras de segurança no Firestore para evitar acesso indevido.
- Rastreabilidade:
  - Registro de autor, data/hora e histórico de revisão.
- Confiabilidade:
  - Operações críticas (criar diário + incrementar contador) via transação.
- Usabilidade em campo:
  - Interface mobile-first com foco em gravação rápida e revisão simples.

## 6. Diferenciais do MVP
- Redução de Tempo: economia aproximada de 40 minutos por dia no preenchimento manual.
- Padronização: relatórios com estrutura técnica uniforme, independentemente do autor.
- Acessibilidade Operacional: entrada por voz adequada para ambiente de obra.

## 7. Escopo de Entrega do Beta
- Login por e-mail/senha.
- Seleção de obras autorizadas.
- Captura de voz e transcrição.
- Geração de RDO técnico via Gemini.
- Edição e confirmação do texto.
- Salvamento em diarios_obras com vínculo de obra e número sequencial.
- Preenchimento automático resumido de clima (manhã/tarde/noite).
- Campos de assinatura no documento final.

## 8. Próximos Passos de Implementação
1. Definir projeto Firebase (Auth + Firestore + regras de segurança).
2. Implementar fluxo de autenticação e consulta de obras autorizadas.
3. Implementar captura de áudio, transcrição e integração com Gemini.
4. Integrar API de clima com agregação por períodos do dia.
5. Persistir RDO com transação para contador sequencial por obra.
6. Finalizar tela de revisão, edição e assinatura.
7. Executar testes de campo com usuários piloto e ajustar prompt/UX.