// Assistente: o que entra no RDO e o contrato do servidor (com um Ollama falso, sem o modelo real).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { aplicarRespostaChat, oQueFalta } from '../services/rdo-chat.ts';
import { novoRdo, validarRdo } from '../services/rdo-model.ts';

describe('assistente preenche o RDO', () => {
  const resposta = {
    resposta: 'Anotado.',
    jornadaHoras: 9,
    clima: [{ turno: 'tarde', condicao: 'chuva_forte', praticavel: false }],
    efetivo: [{ funcao: 'pedreiro', quantidade: 3 }],
    atividades: [{ descricao: 'Concretagem da laje', local: '2º pavimento', progresso: 50, situacao: 'andamento' }],
    materiais: [{ nome: 'Cimento', quantidade: 0, unidade: 'sc' }],
    semNada: ['ocorrencias'],
  };

  it('preenche, padroniza nomes e não inventa quantidade', () => {
    const r = aplicarRespostaChat(novoRdo(), resposta);
    assert.deepEqual(r.dados.efetivo, [{ funcao: 'Pedreiro', quantidade: 3 }]);
    assert.equal(r.dados.clima.tarde.praticavel, false);
    assert.equal(r.dados.materiais.length, 0);
    assert.deepEqual(validarRdo(r.dados), []);
  });

  it('corrigir um número substitui em vez de duplicar', () => {
    const um = aplicarRespostaChat(novoRdo(), resposta).dados;
    const dois = aplicarRespostaChat(um, { efetivo: [{ funcao: 'PEDREIRO', quantidade: 5 }] }).dados;
    assert.deepEqual(dois.efetivo, [{ funcao: 'Pedreiro', quantidade: 5 }]);
  });

  it('repetição da IA não é anunciada de novo', () => {
    const um = aplicarRespostaChat(novoRdo(), resposta).dados;
    assert.deepEqual(aplicarRespostaChat(um, resposta).preenchidos, []);
  });

  it('não aceita o que a pessoa não disse', () => {
    const inventado = { efetivo: [{ funcao: 'Encarregado', quantidade: 1 }], ocorrencias: [{ tipo: 'outro', descricao: 'x' }], clima: [{ turno: 'manha', condicao: 'nublado' }] };
    const r = aplicarRespostaChat(novoRdo(), inventado, 'não teve nenhuma ocorrência');
    assert.deepEqual(r.dados, novoRdo());
    assert.deepEqual(r.informados, ['ocorrencias']);
    assert.equal(aplicarRespostaChat(novoRdo(), resposta, '3 pedreiros, choveu forte').dados.efetivo.length, 1);
  });

  it('não repete serviço que a mensagem não citou e completa a chuva esquecida', () => {
    const r = aplicarRespostaChat(novoRdo(), resposta, 'usamos uma betoneira');
    assert.equal(r.dados.atividades.length, 0);
    const chuva = aplicarRespostaChat(novoRdo(), {}, 'choveu forte à tarde, não deu pra trabalhar');
    assert.deepEqual(chuva.dados.clima.tarde, { condicao: 'chuva_forte', praticavel: false });
  });

  it('ignora lixo vindo da IA', () => {
    for (const lixo of [null, 'texto', [], { efetivo: 'muitos', clima: [{ turno: 'x', condicao: 'neve' }], jornadaHoras: 99, atividades: [null, { descricao: '' }] }]) {
      assert.deepEqual(aplicarRespostaChat(novoRdo(), lixo).dados, novoRdo());
    }
  });

  it('diz o que falta e para de perguntar quando não houve', () => {
    const r = aplicarRespostaChat(novoRdo(), resposta);
    assert.deepEqual(oQueFalta(r.dados, new Set(r.informados)), ['quais máquinas foram usadas', 'se chegou material']);
  });
});

describe('servidor /chat', () => {
  let falso; let servidor; let recebido; let conteudo;
  const url = 'http://127.0.0.1:8791';
  const chat = (body) => fetch(`${url}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  before(async () => {
    falso = http.createServer(async (req, res) => {
      let corpo = '';
      for await (const parte of req) corpo += parte;
      recebido = JSON.parse(corpo || '{}');
      res.end(JSON.stringify({ message: { content: conteudo } }));
    });
    await new Promise((resolve) => falso.listen(11499, '127.0.0.1', resolve));
    // Sem variáveis de autenticação: servidor de teste só no loopback.
    const env = { ...process.env, AI_PORT: '8791', OLLAMA_URL: 'http://127.0.0.1:11499', FIREBASE_AUTH_EMULATOR_HOST: '', FIREBASE_API_KEY: '' };
    servidor = spawn(process.execPath, ['server/ai-server.mjs'], { env, stdio: 'ignore' });
    for (let i = 0; i < 100; i += 1) {
      if (await fetch(`${url}/health`).then(() => true, () => false)) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('servidor de IA não subiu');
  });

  after(() => {
    servidor.kill();
    falso.close();
  });

  it('pede JSON ao modelo e devolve o objeto', async () => {
    conteudo = JSON.stringify({ resposta: 'ok', efetivo: [] });
    const response = await chat({ mensagem: '3 pedreiros', historico: [{ autor: 'bot', texto: 'Oi' }] });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).dados.resposta, 'ok');
    assert.equal(recebido.format.type, 'object');
    assert.equal(recebido.messages.at(-1).content, '3 pedreiros');
  });

  it('recusa mensagem vazia e avisa quando o modelo não devolve JSON', async () => {
    assert.equal((await chat({ mensagem: '' })).status, 400);
    conteudo = 'não sou json';
    assert.equal((await chat({ mensagem: 'oi' })).status, 502);
  });
});
