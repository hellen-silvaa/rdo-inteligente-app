// Aplica no RDO o que o assistente entendeu. A resposta da IA é tratada como dado não confiável:
// só entra o que passa por aqui. "O que falta" é calculado pelo app, não pela IA.
import { CONDICOES, FUNCOES, EQUIPAMENTOS, SITUACOES_ATIVIDADE, SITUACOES_EQUIPAMENTO, TIPOS_OCORRENCIA, type RdoDados } from './rdo-model.ts';

export type Assunto = 'atividades' | 'efetivo' | 'clima' | 'equipamentos' | 'materiais' | 'ocorrencias';

const objetos = (value: unknown) =>
  Array.isArray(value) ? value.slice(0, 30).filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object') : [];
const texto = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const numero = (value: unknown, max: number) => (typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= max ? value : 0);
const opcao = <K extends string>(lista: readonly { key: K }[], value: unknown) => lista.find((item) => item.key === value)?.key;
const igual = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0;
const padronizar = (nome: string, lista: readonly string[]) => lista.find((item) => igual(item, nome)) ?? nome;

const simples = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// "Não teve ocorrência", "sem material": decidido pelo texto, sem depender da IA.
const NEGACOES: [Assunto, RegExp][] = [
  ['ocorrencias', /\b(nao|sem|nenhuma?)\b[^.;,]*\b(ocorrencia|acidente|problema)/],
  ['materiais', /\b(nao|sem|nenhum)\b[^.;,]*\b(material|materiais|entrega)/],
  ['equipamentos', /\b(nao|sem|nenhuma?)\b[^.;,]*\b(maquina|equipamento)/],
];

/** Substitui o item de mesmo nome ou acrescenta no fim. */
function juntar<T>(lista: T[], novo: T, chave: (item: T) => string) {
  const i = lista.findIndex((item) => igual(chave(item), chave(novo)));
  return i < 0 ? [...lista, novo] : lista.map((item, indice) => (indice === i ? novo : item));
}

/**
 * mensagem: o que a pessoa escreveu. Pessoa, máquina, material e clima só entram se estiverem nela,
 * porque o modelo às vezes inventa.
 */
export function aplicarRespostaChat(atual: RdoDados, bruto: unknown, mensagem?: string) {
  const dito = mensagem === undefined ? null : simples(mensagem);
  const citado = (nome: string) => dito === null || dito.includes(simples(nome).split(' ')[0].slice(0, 5));
  // Serviço: ao menos uma palavra da descrição precisa estar no que a pessoa disse.
  const relacionado = (descricao: string) => dito === null || simples(descricao).split(/W+/).some((p) => p.length >= 4 && dito.includes(p.slice(0, 5)));
  const falouDoTempo = dito === null || /chuv|sol|ensolarad|nublad|garoa|temporal|tempo|nuve|ceu|praticav/.test(dito);
  const negados = NEGACOES.filter(([, padrao]) => dito !== null && padrao.test(dito)).map(([assunto]) => assunto);
  const r = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>;
  const dados: RdoDados = { ...atual, clima: { ...atual.clima } };
  const preenchidos: string[] = [];
  const informados = new Set<Assunto>();
  /** Só anuncia o que mudou: a IA às vezes repete o que já estava preenchido. */
  const anunciar = (antes: unknown, depois: unknown, descricao: string) => {
    if (JSON.stringify(antes) !== JSON.stringify(depois)) preenchidos.push(descricao);
  };

  const horas = numero(r.jornadaHoras, 24);
  if (horas) {
    anunciar(dados.jornadaHoras, horas, `Jornada: ${horas}h`);
    dados.jornadaHoras = horas;
  }

  for (const item of objetos(r.clima)) {
    const turno = item.turno === 'manha' || item.turno === 'tarde' || item.turno === 'noite' ? item.turno : null;
    const condicao = opcao(CONDICOES, item.condicao);
    if (!turno || !condicao || !falouDoTempo) continue;
    const novo = { condicao, praticavel: item.praticavel !== false };
    informados.add('clima');
    const nome = turno === 'manha' ? 'manhã' : turno;
    anunciar(dados.clima[turno], novo, `Clima da ${nome}: ${CONDICOES.find((c) => c.key === condicao)!.label}${novo.praticavel ? '' : ' (impraticável)'}`);
    dados.clima[turno] = novo;
  }

  // O modelo às vezes esquece a chuva: completamos quando o turno foi dito.
  if (dito && /\b(chov|chuv)/.test(dito) && !/\b(nao|sem) (chov|chuv)/.test(dito) && !informados.has('clima')) {
    const turno = /\btarde\b/.test(dito) ? 'tarde' : /\bmanha\b/.test(dito) ? 'manha' : /\bnoite\b/.test(dito) ? 'noite' : null;
    if (turno) {
      const forte = /forte|temporal|muita chuva/.test(dito);
      const novo = { condicao: forte ? ('chuva_forte' as const) : ('chuva_fraca' as const), praticavel: !/nao deu|impratic/.test(dito) };
      informados.add('clima');
      anunciar(dados.clima[turno], novo, `Clima da ${turno === 'manha' ? 'manhã' : turno}: chuva ${forte ? 'forte' : 'fraca'}${novo.praticavel ? '' : ' (impraticável)'}`);
      dados.clima[turno] = novo;
    }
  }

  for (const item of objetos(r.efetivo)) {
    const funcao = padronizar(texto(item.funcao, 40), FUNCOES);
    const quantidade = Math.round(numero(item.quantidade, 999));
    if (!funcao || !quantidade || !citado(funcao)) continue;
    const antes = dados.efetivo;
    dados.efetivo = juntar(antes, { funcao, quantidade }, (e) => e.funcao);
    informados.add('efetivo');
    anunciar(antes, dados.efetivo, `Equipe: ${quantidade} ${funcao}`);
  }

  for (const item of objetos(r.equipamentos)) {
    const nome = padronizar(texto(item.nome, 40), EQUIPAMENTOS);
    if (!nome || negados.includes('equipamentos') || !citado(nome)) continue;
    const quantidade = Math.round(numero(item.quantidade, 500)) || 1;
    const situacao = opcao(SITUACOES_EQUIPAMENTO, item.situacao) ?? 'operando';
    const antes = dados.equipamentos;
    dados.equipamentos = juntar(antes, { nome, quantidade, situacao }, (e) => e.nome);
    informados.add('equipamentos');
    anunciar(antes, dados.equipamentos, `Máquina: ${quantidade} ${nome}`);
  }

  for (const item of objetos(r.atividades)) {
    const descricao = texto(item.descricao, 300);
    if (!descricao || !relacionado(descricao)) continue;
    const situacao = opcao(SITUACOES_ATIVIDADE, item.situacao) ?? 'andamento';
    const progresso = situacao === 'concluida' ? 100 : Math.round(numero(item.progresso, 100));
    informados.add('atividades');
    if (dados.atividades.some((a) => igual(a.descricao, descricao) && a.situacao === situacao)) continue;
    dados.atividades = juntar(dados.atividades, { descricao, local: texto(item.local, 120), progresso, situacao }, (a) => a.descricao);
    preenchidos.push(`Serviço: ${descricao}`);
  }

  for (const item of objetos(r.materiais)) {
    const nome = texto(item.nome, 80);
    const quantidade = numero(item.quantidade, 1_000_000);
    if (!nome || !quantidade || negados.includes('materiais') || !citado(nome)) continue; // sem quantidade não inventamos uma
    const antes = dados.materiais;
    dados.materiais = juntar(antes, { nome, quantidade, unidade: texto(item.unidade, 12) }, (m) => m.nome);
    informados.add('materiais');
    anunciar(antes, dados.materiais, `Material: ${quantidade} ${texto(item.unidade, 12)} ${nome}`);
  }

  for (const item of objetos(r.ocorrencias)) {
    const descricao = texto(item.descricao, 500);
    if (!descricao || negados.includes('ocorrencias')) continue;
    const tipo = opcao(TIPOS_OCORRENCIA, item.tipo) ?? 'outro';
    const antes = dados.ocorrencias;
    dados.ocorrencias = juntar(antes, { tipo, descricao }, (o) => o.descricao);
    informados.add('ocorrencias');
    anunciar(antes, dados.ocorrencias, `Ocorrência: ${descricao}`);
  }

  const observacao = texto(r.observacoes, 1000);
  if (observacao && !dados.observacoes.includes(observacao)) {
    dados.observacoes = [dados.observacoes, observacao].filter(Boolean).join('\n').slice(0, 4000);
    preenchidos.push(`Observação: ${observacao}`);
  }

  // A pessoa disse que não houve: para de perguntar.
  for (const assunto of Array.isArray(r.semNada) ? r.semNada : []) {
    if (assunto === 'equipamentos' || assunto === 'materiais' || assunto === 'ocorrencias') informados.add(assunto);
  }

  negados.forEach((assunto) => informados.add(assunto));

  return { dados, preenchidos, informados: [...informados], resposta: texto(r.resposta, 600) };
}

const PERGUNTAS: Record<Assunto, string> = {
  atividades: 'quais serviços foram feitos',
  efetivo: 'quantas pessoas trabalharam e em que funções',
  clima: 'como estava o tempo',
  equipamentos: 'quais máquinas foram usadas',
  materiais: 'se chegou material',
  ocorrencias: 'se houve alguma ocorrência',
};

export function oQueFalta(dados: RdoDados, informados: ReadonlySet<Assunto>) {
  return (Object.keys(PERGUNTAS) as Assunto[])
    .filter((assunto) => !informados.has(assunto) && (assunto === 'clima' || dados[assunto].length === 0))
    .map((assunto) => PERGUNTAS[assunto]);
}
