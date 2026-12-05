// HTML do PDF. Função pura (testada nos cenários); todo texto do usuário é escapado.
import { NOMES_TURNO, STATUS_LABEL, type NomeTurno, type RdoDados, type StatusRdo, CONDICOES, dataBr, secoesRdo, textoEfetivo } from './rdo-model.ts';

export type RdoImpresso = {
  obraNome: string;
  numero: number;
  texto: string;
  dados: RdoDados | null;
  efetivoEquipe: string | null;
  status: StatusRdo | null;
  aprovadoNome: string | null;
  emitidoEm: string;
  clima: string | null;
  local: string | null;
  fotos: { imagem: string; legenda: string }[];
  logo: string | null;
};

export function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

export function montarHtml(rdo: RdoImpresso) {
  const e = escapeHtml;
  const secao = (titulo: string, corpo: string) => `<section><h2>${titulo}</h2>${corpo}</section>`;
  const dados = rdo.dados;

  const clima = dados
    ? `<table><tr>${(Object.keys(NOMES_TURNO) as NomeTurno[]).map((t) => `<th>${NOMES_TURNO[t]}</th>`).join('')}</tr><tr>${(Object.keys(NOMES_TURNO) as NomeTurno[])
        .map((t) => `<td>${e(CONDICOES.find((c) => c.key === dados.clima[t].condicao)?.label ?? '')}<br><b>${dados.clima[t].praticavel ? 'Praticável' : 'Impraticável'}</b></td>`)
        .join('')}</tr></table>`
    : '';
  const corpo = dados
    ? secoesRdo(dados).map((s) => secao(s.titulo, `<ul>${s.itens.map((item) => `<li>${e(item)}</li>`).join('')}</ul>`)).join('')
    : secao('Relato técnico', `<p>${e(rdo.texto || 'Sem conteúdo.')}</p>`);
  const fotos = rdo.fotos.length
    ? secao('Registro fotográfico', `<div class="fotos">${rdo.fotos.map((f) => `<figure><img src="${e(f.imagem)}" alt=""><figcaption>${e(f.legenda)}</figcaption></figure>`).join('')}</div>`)
    : '';

  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: blob: http: https:">
<title>RDO ${rdo.numero} - ${e(rdo.obraNome)}</title>
<style>
@page{size:A4;margin:14mm}body{font-family:Arial,Helvetica,sans-serif;color:#111;font-size:12px;line-height:1.45;margin:0}
header{display:flex;justify-content:space-between;align-items:center;border-bottom:4px solid #111;padding-bottom:10px}
h1{font-size:22px;margin:0;text-transform:uppercase}header img{height:64px}
h2{font-size:12px;text-transform:uppercase;letter-spacing:1px;border-bottom:1px solid #bbb;padding-bottom:4px;margin:18px 0 8px}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:4px 18px;margin-top:12px}
table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:6px;text-align:left}
p{white-space:pre-wrap;margin:0}ul{margin:0;padding-left:18px}li{white-space:pre-wrap}
.fotos{display:grid;grid-template-columns:1fr 1fr;gap:10px}figure{margin:0;break-inside:avoid}figure img{width:100%;max-height:220px;object-fit:cover}
.assinaturas{display:flex;gap:20px;margin-top:52px;break-inside:avoid}.assinaturas div{flex:1;border-top:1px solid #111;padding-top:4px;font-size:11px}
</style></head><body>
<header><div><h1>Relatório Diário de Obra</h1><div>${e(rdo.obraNome)}</div></div>${rdo.logo ? `<img src="${e(rdo.logo)}" alt="Logo">` : ''}</header>
<div class="meta">
<div><b>RDO nº:</b> ${rdo.numero}</div><div><b>Data:</b> ${dados ? e(dataBr(dados.dataRef)) : e(rdo.emitidoEm)}</div>
<div><b>Emitido em:</b> ${e(rdo.emitidoEm)}</div><div><b>Local:</b> ${e(rdo.local ?? 'Não informado')}</div>
<div><b>Situação:</b> ${rdo.status ? STATUS_LABEL[rdo.status] : 'Registrado'}${rdo.status === 'aprovado' && rdo.aprovadoNome ? ` por ${e(rdo.aprovadoNome)}` : ''}</div>
</div>
${secao('Condições do tempo', `${clima}<p>${e(rdo.clima ?? (dados ? '' : 'Não informado.'))}</p>`)}
${secao('Efetivo', `<p>${e(dados ? textoEfetivo(dados) : (rdo.efetivoEquipe ?? 'Não informado.'))}</p>`)}
${corpo}${fotos}
<div class="assinaturas"><div>Engenheiro responsável</div><div>Gerente do contrato</div><div>Fiscalização do contrato</div></div>
</body></html>`;
}
