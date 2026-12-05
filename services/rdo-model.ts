// Modelo do RDO. Sem imports: o app e os testes usam exatamente este mesmo código.

export const CONDICOES = [
  { key: 'sol', label: 'Sol' },
  { key: 'nublado', label: 'Nublado' },
  { key: 'chuva_fraca', label: 'Chuva fraca' },
  { key: 'chuva_forte', label: 'Chuva forte' },
] as const;

export const TIPOS_OBRA = ['Residencial', 'Comercial', 'Industrial', 'Rodoviária', 'Saneamento', 'Ponte/Viaduto', 'Reforma', 'Elétrica', 'Outra'] as const;

export const FUNCOES = ['Engenheiro', 'Mestre', 'Encarregado', 'Pedreiro', 'Servente', 'Armador', 'Carpinteiro', 'Eletricista', 'Encanador', 'Pintor', 'Operador', 'Técnico de segurança'] as const;

export const EQUIPAMENTOS = ['Betoneira', 'Retroescavadeira', 'Escavadeira', 'Caminhão', 'Guindaste', 'Grua', 'Andaime', 'Compactador', 'Vibrador', 'Gerador'] as const;

export const SITUACOES_EQUIPAMENTO = [
  { key: 'operando', label: 'Operando' },
  { key: 'parado', label: 'Parado' },
  { key: 'manutencao', label: 'Manutenção' },
] as const;

export const SITUACOES_ATIVIDADE = [
  { key: 'andamento', label: 'Em andamento' },
  { key: 'concluida', label: 'Concluída' },
  { key: 'paralisada', label: 'Paralisada' },
] as const;

export const TIPOS_OCORRENCIA = [
  { key: 'acidente', label: 'Acidente' },
  { key: 'quase_acidente', label: 'Quase acidente' },
  { key: 'atraso', label: 'Atraso' },
  { key: 'material', label: 'Falta de material' },
  { key: 'clima', label: 'Clima' },
  { key: 'paralisacao', label: 'Paralisação' },
  { key: 'visita', label: 'Visita/Fiscalização' },
  { key: 'projeto', label: 'Divergência de projeto' },
  { key: 'outro', label: 'Outro' },
] as const;

export const STATUS_LABEL = { enviado: 'Aguardando aprovação', aprovado: 'Aprovado', devolvido: 'Devolvido' } as const;
export type StatusRdo = keyof typeof STATUS_LABEL;

type Key<T extends readonly { key: string }[]> = T[number]['key'];
export type Condicao = Key<typeof CONDICOES>;
export type Turno = { condicao: Condicao; praticavel: boolean };
export type NomeTurno = 'manha' | 'tarde' | 'noite';

export type RdoDados = {
  dataRef: string; // AAAA-MM-DD (permite lançamento retroativo)
  clima: Record<NomeTurno, Turno>;
  jornadaHoras: number;
  efetivo: { funcao: string; quantidade: number }[];
  equipamentos: { nome: string; quantidade: number; situacao: Key<typeof SITUACOES_EQUIPAMENTO> }[];
  atividades: { descricao: string; local: string; progresso: number; situacao: Key<typeof SITUACOES_ATIVIDADE> }[];
  materiais: { nome: string; quantidade: number; unidade: string }[];
  ocorrencias: { tipo: Key<typeof TIPOS_OCORRENCIA>; descricao: string }[];
  observacoes: string;
};

export const NOMES_TURNO: Record<NomeTurno, string> = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };

export function hojeLocal(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const dataBr = (iso: string) => iso.split('-').reverse().join('/');

/** Aceita "05/12/2026" e devolve "2026-12-05"; null se a data não existir. */
export function parseDataBr(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  return hojeLocal(new Date(`${iso}T12:00:00`)) === iso ? iso : null;
}

export function novoRdo(dataRef = hojeLocal()): RdoDados {
  const turno = (): Turno => ({ condicao: 'sol', praticavel: true });
  return {
    dataRef,
    clima: { manha: turno(), tarde: turno(), noite: turno() },
    jornadaHoras: 8,
    efetivo: [],
    equipamentos: [],
    atividades: [],
    materiais: [],
    ocorrencias: [],
    observacoes: '',
  };
}

export const totalPessoas = (dados: RdoDados) => dados.efetivo.reduce((sum, item) => sum + item.quantidade, 0);
export const homemHora = (dados: RdoDados) => totalPessoas(dados) * dados.jornadaHoras;

const quantidadeValida = (value: number, max: number) => Number.isFinite(value) && value > 0 && value <= max;

export function validarRdo(dados: RdoDados, hoje = hojeLocal()) {
  const erros: string[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dados.dataRef)) erros.push('Data inválida.');
  else if (dados.dataRef > hoje) erros.push('A data do RDO não pode ser futura.');
  if (!quantidadeValida(dados.jornadaHoras, 24)) erros.push('A jornada deve ter entre 1 e 24 horas.');
  if (dados.atividades.length === 0 && dados.ocorrencias.length === 0 && !dados.observacoes.trim()) {
    erros.push('Registre ao menos uma atividade, ocorrência ou observação.');
  }
  if (dados.atividades.some((item) => !item.descricao.trim())) erros.push('Há atividade sem descrição.');
  if (dados.atividades.some((item) => item.progresso < 0 || item.progresso > 100)) erros.push('O avanço deve ficar entre 0 e 100%.');
  if (dados.ocorrencias.some((item) => !item.descricao.trim())) erros.push('Há ocorrência sem descrição.');
  if (dados.efetivo.some((item) => !item.funcao.trim() || !quantidadeValida(item.quantidade, 2000))) erros.push('Efetivo com função ou quantidade inválida.');
  if (dados.equipamentos.some((item) => !item.nome.trim() || !quantidadeValida(item.quantidade, 500))) erros.push('Equipamento com nome ou quantidade inválida.');
  if (dados.materiais.some((item) => !item.nome.trim() || !quantidadeValida(item.quantidade, 1_000_000))) erros.push('Material com nome ou quantidade inválida.');
  if ([dados.efetivo, dados.equipamentos, dados.atividades, dados.materiais, dados.ocorrencias].some((list) => list.length > 80)) {
    erros.push('Limite de 80 itens por seção.');
  }
  if (comporTexto(dados).length > 20000) erros.push('O texto do RDO passou do limite de 20 mil caracteres.');
  return erros;
}

const rotulo = <K extends string>(list: readonly { key: K; label: string }[], key: K) => list.find((item) => item.key === key)?.label ?? key;

export const textoEfetivo = (dados: RdoDados) =>
  dados.efetivo.length === 0 ? 'Não informado.' : `${dados.efetivo.map((item) => `${item.quantidade} ${item.funcao}`).join(', ')} (total ${totalPessoas(dados)}, ${homemHora(dados)} homem-hora)`;

export const textoClima = (dados: RdoDados) =>
  (Object.keys(NOMES_TURNO) as NomeTurno[])
    .map((turno) => `${NOMES_TURNO[turno]}: ${rotulo(CONDICOES, dados.clima[turno].condicao)}, ${dados.clima[turno].praticavel ? 'praticável' : 'impraticável'}`)
    .join('\n');

export function secoesRdo(dados: RdoDados) {
  return [
    { titulo: 'Atividades realizadas', itens: dados.atividades.map((a) => `${a.descricao.trim()}${a.local.trim() ? ` (${a.local.trim()})` : ''} - ${rotulo(SITUACOES_ATIVIDADE, a.situacao)}, ${a.progresso}%`) },
    { titulo: 'Equipamentos', itens: dados.equipamentos.map((e) => `${e.quantidade} ${e.nome} - ${rotulo(SITUACOES_EQUIPAMENTO, e.situacao)}`) },
    { titulo: 'Materiais recebidos', itens: dados.materiais.map((m) => `${m.nome}: ${m.quantidade} ${m.unidade}`.trim()) },
    { titulo: 'Ocorrências', itens: dados.ocorrencias.map((o) => `${rotulo(TIPOS_OCORRENCIA, o.tipo)}: ${o.descricao.trim()}`) },
    { titulo: 'Observações', itens: dados.observacoes.trim() ? [dados.observacoes.trim()] : [] },
  ].filter((secao) => secao.itens.length > 0);
}

export function comporTexto(dados: RdoDados) {
  return secoesRdo(dados)
    .map((secao) => `${secao.titulo.toUpperCase()}\n${secao.itens.map((item) => `- ${item}`).join('\n')}`)
    .join('\n\n');
}

export function resumoObra(lista: { dados: RdoDados | null; status: StatusRdo | null }[]) {
  const comDados = lista.flatMap((item) => (item.dados ? [item.dados] : []));
  return {
    rdos: lista.length,
    pendentes: lista.filter((item) => item.status === 'enviado' || item.status === 'devolvido').length,
    homemHora: comDados.reduce((sum, dados) => sum + homemHora(dados), 0),
    diasImpraticaveis: new Set(comDados.filter((d) => !d.clima.manha.praticavel || !d.clima.tarde.praticavel).map((d) => d.dataRef)).size,
    acidentes: comDados.reduce((sum, d) => sum + d.ocorrencias.filter((o) => o.tipo === 'acidente').length, 0),
  };
}

/** CSV para Excel. Células que começam com = + - @ são neutralizadas (injeção de fórmula). */
export function gerarCsv(lista: { numero: number; dados: RdoDados | null; status: StatusRdo | null; texto: string }[]) {
  const celula = (value: string | number) => {
    const text = String(value);
    return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
  };
  const linhas = lista.map((item) => [
    item.numero,
    item.dados ? dataBr(item.dados.dataRef) : '',
    item.status ? STATUS_LABEL[item.status] : '',
    item.dados ? totalPessoas(item.dados) : '',
    item.dados ? homemHora(item.dados) : '',
    item.dados ? item.dados.ocorrencias.length : '',
    item.texto,
  ]);
  return '﻿' + [['RDO', 'Data', 'Situação', 'Pessoas', 'Homem-hora', 'Ocorrências', 'Texto'], ...linhas].map((linha) => linha.map(celula).join(';')).join('\r\n');
}
