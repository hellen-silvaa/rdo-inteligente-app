# Avaliação, melhorias e preços (05/12/2026)

## Nota

- Como estava no início: **4/10**. Boa ideia, mas sem regras de segurança, qualquer pessoa virava Adm e o clima por período não funcionava.
- Agora: **7/10** como MVP para piloto. Ainda **não** está pronto para vender.

O que segura a nota: sem teste em celular real, sem cobrança, sem sincronização offline automática, sem assinatura digital e IA presa a um computador.

## Melhorias sugeridas, por prioridade

1. Testar em Android e iPhone reais (câmera, GPS, microfone, PDF).
2. Offline de verdade: fila que envia o RDO quando o sinal voltar. É o maior ganho para o engenheiro.
3. Assinatura na tela e aceite com registro de data, hora e CREA.
4. Hospedar a IA em um servidor próprio com HTTPS (hoje o celular depende do PC ligado).
5. Notificação para o aprovador e lembrete de "RDO de hoje pendente".
6. Logo e cabeçalho de cada empresa no PDF.
7. Painel geral com todas as obras e curva de avanço.
8. Cronograma e medições ligados às atividades.
9. Exportar o mês inteiro em um PDF.
10. Trocar `expo-av` (descontinuado) por `expo-audio`.

## Concorrentes

Valores vistos nas páginas por meio de busca; confirme antes de decidir.

| App | Preço anunciado | Teste |
| --- | --- | --- |
| [Meu RDO](https://meurdo.com.br/) | grátis (1 obra) ou R$ 49,99/mês | plano gratuito |
| [Obras Check](https://www.obrascheck.com.br/rdo) | R$ 90 a R$ 110/mês por obra | 14 dias |
| [ObraUp](https://www.obraup.com.br/) | R$ 147/mês | - |
| [Obrafit](https://obrafit.com.br/) | R$ 189,99/mês | - |
| [Diário de Obra](https://diariodeobras.net/promocao/) | a partir de R$ 850/ano (2 obras, 3 usuários) | teste grátis |

Esses são produtos mais completos e já estabelecidos. O diferencial possível aqui é registrar por voz, de forma simples e barata.

## Proposta de planos (sugestão, ainda não implementada)

| Recurso | Grátis | Pro: R$ 59/mês | Equipe: R$ 149/mês |
| --- | --- | --- | --- |
| Obras ativas | 1 | 5 | ilimitadas |
| Usuários | 2 | 5 | 20 |
| RDOs | 30/mês | ilimitados | ilimitados |
| Fotos por RDO | 2 | 8 | 8 |
| Clima por GPS | sim | sim | sim |
| PDF | com marca do app | com sua logo | com logo por obra |
| Aprovação e devolução | não | sim | sim |
| Voz e IA | não | sim | sim |
| Planilha CSV e painel | não | sim | sim |
| Suporte | e-mail | e-mail | prioritário |

- Anual: 2 meses grátis (Pro R$ 590, Equipe R$ 1.490).
- **Teste grátis de 7 dias** do Pro, sem cartão; depois volta ao Grátis sem apagar dados. Concorrentes oferecem 14 dias: vale medir se 7 bastam, porque o RDO é um hábito diário.
- Segurança, backup e exportação dos próprios dados não devem ser recurso pago.
- Para cobrar falta: limites validados no servidor (não só na tela), meio de pagamento, termos de uso e política de privacidade (LGPD). Servidor de IA e armazenamento passam a ter custo quando houver clientes.

## Fora do que o app atende hoje

Os 100 cenários em `CENARIOS.md` testam o que o app se propõe a fazer. Estes casos **não** são atendidos:

- enviar RDO automaticamente depois de ficar sem internet;
- assinatura desenhada ou certificado ICP-Brasil;
- notificações;
- cronograma, medição e orçamento;
- integração com ERP ou BIM;
- vídeo ou mais de 8 fotos por envio;
- logo diferente por empresa;
- painel somando várias obras;
- controle de ponto individual;
- cobrança de assinatura dentro do app.
