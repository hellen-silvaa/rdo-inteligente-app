// 100 cenários de uso: 10 tipos de obra x 8 situações de campo + 20 de fluxo, permissão e borda.
// Cada cenário de campo valida, grava no emulador com as regras reais, relê e gera PDF (HTML) e CSV.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';

import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, updateDoc, writeBatch,
} from 'firebase/firestore';

import { adminSet } from '../scripts/emulator-utils.mjs';
import { comNovaTentativa, conteudoDoRdo } from '../services/rdo-docs.ts';
import { montarHtml, escapeHtml } from '../services/rdo-html.ts';
import { gerarCsv, hojeLocal, homemHora, novoRdo, resumoObra, validarRdo } from '../services/rdo-model.ts';
import { client, criarRdo, denied, encerrar, run } from './apoio.mjs';

const TIPOS = {
  Residencial: ['Concretagem da laje do 2º pavimento', 'Pedreiro', 'Betoneira', 'Cimento CP-II', 'sc'],
  Comercial: ['Montagem de fachada em pele de vidro', 'Vidraceiro', 'Grua', 'Perfil de alumínio', 'm'],
  Industrial: ['Execução de piso de alta resistência', 'Operador', 'Compactador', 'Concreto fck 35', 'm³'],
  Rodoviária: ['Pavimentação CBUQ do km 12 ao km 13', 'Operador', 'Caminhão', 'CBUQ', 't'],
  Saneamento: ['Assentamento de rede de esgoto DN 200', 'Encanador', 'Retroescavadeira', 'Tubo PVC DN 200', 'm'],
  'Ponte/Viaduto': ['Protensão das vigas do vão 2', 'Armador', 'Guindaste', 'Cordoalha CP-190', 'kg'],
  Reforma: ['Demolição de alvenaria e retirada de entulho', 'Servente', 'Gerador', 'Argamassa', 'sc'],
  Elétrica: ['Lançamento de cabos e montagem de quadro', 'Eletricista', 'Andaime', 'Cabo 16 mm²', 'm'],
  Hospitalar: ['Instalação de rede de gases medicinais', 'Instalador', 'Gerador', 'Tubo de cobre', 'm'],
  Portuária: ['Cravação de estacas do píer', 'Mergulhador', 'Guindaste', 'Estaca metálica', 'un'],
};

const dia = (atras) => hojeLocal(new Date(Date.now() - atras * 86_400_000));

const base = ([atividade, funcao]) => ({
  ...novoRdo(),
  efetivo: [{ funcao, quantidade: 4 }, { funcao: 'Servente', quantidade: 2 }].filter((item, i, all) => all.findIndex((x) => x.funcao === item.funcao) === i),
  atividades: [{ descricao: atividade, local: 'Frente 1', progresso: 50, situacao: 'andamento' }],
});

const SITUACOES = {
  'dia normal': (d) => d,
  'chuva forte com dia impraticável': (d) => ({ ...d, clima: { ...d.clima, tarde: { condicao: 'chuva_forte', praticavel: false } }, ocorrencias: [{ tipo: 'clima', descricao: 'Serviço suspenso às 14h.' }], atividades: [{ ...d.atividades[0], situacao: 'paralisada' }] }),
  'acidente com providência': (d) => ({ ...d, ocorrencias: [{ tipo: 'acidente', descricao: 'Corte leve; primeiros socorros e CAT avaliada.' }] }),
  'recebimento de material fracionado': (d, [, , , material, unidade]) => ({ ...d, materiais: [{ nome: material, quantidade: 12.5, unidade }] }),
  'equipamento em manutenção': (d, [, , equipamento]) => ({ ...d, equipamentos: [{ nome: equipamento, quantidade: 1, situacao: 'manutencao' }], ocorrencias: [{ tipo: 'atraso', descricao: 'Equipamento parado por falha hidráulica.' }] }),
  'lançamento retroativo': (d) => ({ ...d, dataRef: dia(3) }),
  'turno estendido noturno': (d) => ({ ...d, jornadaHoras: 12, clima: { ...d.clima, noite: { condicao: 'nublado', praticavel: true } }, observacoes: 'Serviço noturno com iluminação provisória.' }),
  'visita da fiscalização e divergência de projeto': (d) => ({ ...d, ocorrencias: [{ tipo: 'visita', descricao: 'Fiscal vistoriou a frente.' }, { tipo: 'projeto', descricao: 'Cota divergente entre planta e corte.' }] }),
};

const resultados = [];
const cenario = (nome, fn) =>
  it(nome, async () => {
    const registro = { nome, ok: false };
    resultados.push(registro);
    await fn();
    registro.ok = true;
  });

const impresso = (dados, numero, extra = {}) =>
  montarHtml({ obraNome: 'Obra', numero, texto: '', dados, efetivoEquipe: null, status: 'enviado', aprovadoNome: null, emitidoEm: 'hoje', clima: null, local: null, fotos: [], logo: null, ...extra });

let eng; let gerente; let fiscal; let adm; let intruso;
const obra = (id) => adminSet(`obras/${id}`, { nome_obra: id, equipe_autorizada: [eng.email, gerente.email, fiscal.email, adm.email], ultimo_rdo_numero: 0 });
const ler = async (id) => (await getDoc(doc(eng.db, 'diarios_obras', id))).data();

describe('100 cenários de uso', () => {
  before(async () => {
    eng = await client('c-eng', 'Engenheiro');
    gerente = await client('c-ger', 'Gerente');
    fiscal = await client('c-fis', 'Fiscal');
    adm = await client('c-adm', 'Adm');
    intruso = await client('c-int', 'Engenheiro');
  });

  after(async () => {
    writeFileSync(
      'docs/CENARIOS.md',
      `# Cenários de uso testados\n\nGerado por \`npm test\`. Cobre dados, regras de segurança, PDF e CSV; não cobre cliques na tela.\n\n**${resultados.filter((r) => r.ok).length} de ${resultados.length} atendidos.**\n\n| # | Cenário | Resultado |\n| --- | --- | --- |\n${resultados.map((r, i) => `| ${i + 1} | ${r.nome} | ${r.ok ? 'OK' : 'FALHOU'} |`).join('\n')}\n`,
    );
    await encerrar();
  });

  for (const [tipo, info] of Object.entries(TIPOS)) {
    describe(tipo, () => {
      const obraId = `c-${tipo.replace(/\W/g, '')}-${run}`;
      before(() => obra(obraId));

      for (const [situacao, montar] of Object.entries(SITUACOES)) {
        cenario(`${tipo}: ${situacao}`, async () => {
          const dados = montar(base(info), info);
          assert.deepEqual(validarRdo(dados), []);
          const { id, numero } = await criarRdo(eng, obraId, dados);
          const salvo = await ler(id);
          assert.deepEqual(salvo.dados, dados);
          assert.equal(salvo.status, 'enviado');
          const html = impresso(salvo.dados, numero);
          assert.ok(html.includes(escapeHtml(info[0])));
          for (const o of dados.ocorrencias) assert.ok(html.includes(escapeHtml(o.descricao)));
          assert.ok(gerarCsv([{ numero, dados, status: 'enviado', texto: salvo.atividades_dia }]).includes(info[0]));
        });
      }
    });
  }

  describe('fluxo, permissões e bordas', () => {
    const obraId = `c-fluxo-${run}`;
    const dados = base(TIPOS.Residencial);
    const foto = (user, rdoId, imagem = 'data:image/jpeg;base64,AAAA') =>
      addDoc(collection(user.db, 'diarios_obras', rdoId, 'fotos'), { imagem, legenda: 'Laje', criado_por: user.uid, criado_em: serverTimestamp() });
    const aprovar = (user, id) =>
      updateDoc(doc(user.db, 'diarios_obras', id), { status: 'aprovado', aprovado_por: user.uid, aprovado_nome: 'Aprovador', aprovado_em: serverTimestamp() });
    const devolver = (user, id, motivo) => updateDoc(doc(user.db, 'diarios_obras', id), { status: 'devolvido', motivo_devolucao: motivo });
    const corrigir = (user, id, novos) =>
      updateDoc(doc(user.db, 'diarios_obras', id), { ...conteudoDoRdo(novos), status: 'enviado', editado_em: serverTimestamp(), editado_por: user.uid });
    const novo = async () => (await criarRdo(eng, obraId, dados)).id;
    before(() => obra(obraId));

    cenario('Gerente aprova o RDO', async () => {
      const id = await novo();
      await aprovar(gerente, id);
      assert.equal((await ler(id)).status, 'aprovado');
    });
    cenario('Fiscalização aprova o RDO', async () => aprovar(fiscal, await novo()));
    cenario('Engenheiro não aprova o próprio RDO', async () => denied(aprovar(eng, await novo())));
    cenario('RDO aprovado não pode ser editado', async () => {
      const id = await novo();
      await aprovar(gerente, id);
      await denied(corrigir(eng, id, dados));
    });
    cenario('RDO aprovado não pode ser excluído', async () => {
      const id = await novo();
      await aprovar(gerente, id);
      await denied(deleteDoc(doc(adm.db, 'diarios_obras', id)));
    });
    cenario('Devolução, correção e nova aprovação', async () => {
      const id = await novo();
      await devolver(fiscal, id, 'Informar o efetivo noturno.');
      await corrigir(eng, id, { ...dados, observacoes: 'Efetivo noturno informado.' });
      await aprovar(fiscal, id);
      assert.match((await ler(id)).atividades_dia, /noturno/);
    });
    cenario('Devolução sem motivo é recusada', async () => denied(devolver(fiscal, await novo(), '')));
    cenario('Fiscal não altera o conteúdo do relatório', async () => denied(corrigir(fiscal, await novo(), dados)));
    cenario('Foto anexada e lida pela equipe', async () => {
      const id = await novo();
      await foto(eng, id);
      assert.equal((await getDocs(collection(fiscal.db, 'diarios_obras', id, 'fotos'))).size, 1);
    });
    cenario('Quem é de fora não vê as fotos', async () => {
      const id = await novo();
      await foto(eng, id);
      await denied(getDocs(collection(intruso.db, 'diarios_obras', id, 'fotos')));
    });
    cenario('Arquivo que não é JPEG é recusado', async () => denied(foto(eng, await novo(), 'data:text/html;base64,AAAA')));
    cenario('Não entra foto depois da aprovação', async () => {
      const id = await novo();
      await aprovar(gerente, id);
      await denied(foto(eng, id));
    });
    cenario('Data futura é recusada', async () => assert.match(validarRdo({ ...dados, dataRef: dia(-2) }).join(), /futura/));
    cenario('RDO vazio é recusado', async () => assert.ok(validarRdo(novoRdo()).length > 0));
    cenario('Dia sem expediente só com observação é aceito', async () => {
      const feriado = { ...novoRdo(), observacoes: 'Feriado, sem expediente.' };
      assert.deepEqual(validarRdo(feriado), []);
      await criarRdo(eng, obraId, feriado);
    });
    cenario('Obra grande com 300 pessoas calcula homem-hora', async () => {
      const grande = { ...dados, efetivo: [{ funcao: 'Servente', quantidade: 300 }], jornadaHoras: 10 };
      assert.equal(homemHora(grande), 3000);
      assert.deepEqual(validarRdo(grande), []);
      assert.equal(resumoObra([{ dados: grande, status: 'enviado' }]).homemHora, 3000);
    });
    cenario('Texto com HTML não vira código no PDF', async () => {
      const html = impresso({ ...dados, observacoes: '<img src=x onerror=alert(1)>' }, 1);
      assert.ok(!html.includes('<img src=x'));
    });
    cenario('Planilha não executa fórmula digitada no texto', async () => {
      assert.ok(gerarCsv([{ numero: 1, dados: null, status: null, texto: '=HYPERLINK("http://x")' }]).includes(`"'=HYPERLINK`));
    });
    cenario('Duas pessoas salvando ao mesmo tempo não repetem número', async () => {
      const salvar = (user) => comNovaTentativa(() => criarRdo(user, obraId, dados));
      const [a, b] = await Promise.all([salvar(eng), salvar(gerente)]);
      assert.notEqual(a.numero, b.numero);
    });
    cenario('Excluir RDO não renumera os demais', async () => {
      const primeiro = await criarRdo(eng, obraId, dados);
      const segundo = await criarRdo(eng, obraId, dados);
      const batch = writeBatch(adm.db);
      batch.delete(doc(adm.db, 'diarios_obras', primeiro.id));
      await batch.commit();
      assert.equal((await ler(segundo.id)).rdo_numero, segundo.numero);
      assert.equal((await criarRdo(eng, obraId, dados)).numero, segundo.numero + 1);
    });
  });
});
