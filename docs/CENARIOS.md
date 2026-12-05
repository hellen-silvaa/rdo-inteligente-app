# Cenários de uso testados

Gerado por `npm test`. Cobre dados, regras de segurança, PDF e CSV; não cobre cliques na tela.

**100 de 100 atendidos.**

| # | Cenário | Resultado |
| --- | --- | --- |
| 1 | Residencial: dia normal | OK |
| 2 | Residencial: chuva forte com dia impraticável | OK |
| 3 | Residencial: acidente com providência | OK |
| 4 | Residencial: recebimento de material fracionado | OK |
| 5 | Residencial: equipamento em manutenção | OK |
| 6 | Residencial: lançamento retroativo | OK |
| 7 | Residencial: turno estendido noturno | OK |
| 8 | Residencial: visita da fiscalização e divergência de projeto | OK |
| 9 | Comercial: dia normal | OK |
| 10 | Comercial: chuva forte com dia impraticável | OK |
| 11 | Comercial: acidente com providência | OK |
| 12 | Comercial: recebimento de material fracionado | OK |
| 13 | Comercial: equipamento em manutenção | OK |
| 14 | Comercial: lançamento retroativo | OK |
| 15 | Comercial: turno estendido noturno | OK |
| 16 | Comercial: visita da fiscalização e divergência de projeto | OK |
| 17 | Industrial: dia normal | OK |
| 18 | Industrial: chuva forte com dia impraticável | OK |
| 19 | Industrial: acidente com providência | OK |
| 20 | Industrial: recebimento de material fracionado | OK |
| 21 | Industrial: equipamento em manutenção | OK |
| 22 | Industrial: lançamento retroativo | OK |
| 23 | Industrial: turno estendido noturno | OK |
| 24 | Industrial: visita da fiscalização e divergência de projeto | OK |
| 25 | Rodoviária: dia normal | OK |
| 26 | Rodoviária: chuva forte com dia impraticável | OK |
| 27 | Rodoviária: acidente com providência | OK |
| 28 | Rodoviária: recebimento de material fracionado | OK |
| 29 | Rodoviária: equipamento em manutenção | OK |
| 30 | Rodoviária: lançamento retroativo | OK |
| 31 | Rodoviária: turno estendido noturno | OK |
| 32 | Rodoviária: visita da fiscalização e divergência de projeto | OK |
| 33 | Saneamento: dia normal | OK |
| 34 | Saneamento: chuva forte com dia impraticável | OK |
| 35 | Saneamento: acidente com providência | OK |
| 36 | Saneamento: recebimento de material fracionado | OK |
| 37 | Saneamento: equipamento em manutenção | OK |
| 38 | Saneamento: lançamento retroativo | OK |
| 39 | Saneamento: turno estendido noturno | OK |
| 40 | Saneamento: visita da fiscalização e divergência de projeto | OK |
| 41 | Ponte/Viaduto: dia normal | OK |
| 42 | Ponte/Viaduto: chuva forte com dia impraticável | OK |
| 43 | Ponte/Viaduto: acidente com providência | OK |
| 44 | Ponte/Viaduto: recebimento de material fracionado | OK |
| 45 | Ponte/Viaduto: equipamento em manutenção | OK |
| 46 | Ponte/Viaduto: lançamento retroativo | OK |
| 47 | Ponte/Viaduto: turno estendido noturno | OK |
| 48 | Ponte/Viaduto: visita da fiscalização e divergência de projeto | OK |
| 49 | Reforma: dia normal | OK |
| 50 | Reforma: chuva forte com dia impraticável | OK |
| 51 | Reforma: acidente com providência | OK |
| 52 | Reforma: recebimento de material fracionado | OK |
| 53 | Reforma: equipamento em manutenção | OK |
| 54 | Reforma: lançamento retroativo | OK |
| 55 | Reforma: turno estendido noturno | OK |
| 56 | Reforma: visita da fiscalização e divergência de projeto | OK |
| 57 | Elétrica: dia normal | OK |
| 58 | Elétrica: chuva forte com dia impraticável | OK |
| 59 | Elétrica: acidente com providência | OK |
| 60 | Elétrica: recebimento de material fracionado | OK |
| 61 | Elétrica: equipamento em manutenção | OK |
| 62 | Elétrica: lançamento retroativo | OK |
| 63 | Elétrica: turno estendido noturno | OK |
| 64 | Elétrica: visita da fiscalização e divergência de projeto | OK |
| 65 | Hospitalar: dia normal | OK |
| 66 | Hospitalar: chuva forte com dia impraticável | OK |
| 67 | Hospitalar: acidente com providência | OK |
| 68 | Hospitalar: recebimento de material fracionado | OK |
| 69 | Hospitalar: equipamento em manutenção | OK |
| 70 | Hospitalar: lançamento retroativo | OK |
| 71 | Hospitalar: turno estendido noturno | OK |
| 72 | Hospitalar: visita da fiscalização e divergência de projeto | OK |
| 73 | Portuária: dia normal | OK |
| 74 | Portuária: chuva forte com dia impraticável | OK |
| 75 | Portuária: acidente com providência | OK |
| 76 | Portuária: recebimento de material fracionado | OK |
| 77 | Portuária: equipamento em manutenção | OK |
| 78 | Portuária: lançamento retroativo | OK |
| 79 | Portuária: turno estendido noturno | OK |
| 80 | Portuária: visita da fiscalização e divergência de projeto | OK |
| 81 | Gerente aprova o RDO | OK |
| 82 | Fiscalização aprova o RDO | OK |
| 83 | Engenheiro não aprova o próprio RDO | OK |
| 84 | RDO aprovado não pode ser editado | OK |
| 85 | RDO aprovado não pode ser excluído | OK |
| 86 | Devolução, correção e nova aprovação | OK |
| 87 | Devolução sem motivo é recusada | OK |
| 88 | Fiscal não altera o conteúdo do relatório | OK |
| 89 | Foto anexada e lida pela equipe | OK |
| 90 | Quem é de fora não vê as fotos | OK |
| 91 | Arquivo que não é JPEG é recusado | OK |
| 92 | Não entra foto depois da aprovação | OK |
| 93 | Data futura é recusada | OK |
| 94 | RDO vazio é recusado | OK |
| 95 | Dia sem expediente só com observação é aceito | OK |
| 96 | Obra grande com 300 pessoas calcula homem-hora | OK |
| 97 | Texto com HTML não vira código no PDF | OK |
| 98 | Planilha não executa fórmula digitada no texto | OK |
| 99 | Duas pessoas salvando ao mesmo tempo não repetem número | OK |
| 100 | Excluir RDO não renumera os demais | OK |
